// Making a session: the folder (new ones: folders, git, starter files), its entry in the session
// list, then the space with the tabs that were ticked.

import { exec, panes, run, spaces, writeTextFile } from "herdr";
import { basename, dirname, expand, folderName, join, slug, today, windowsPath } from "./paths.js";
import { fill, loadTypes, readTemplate } from "./types.js";
import { recordSession } from "./registry.js";
import { createProject, findProject, mcpConfig, openWindow } from "./easyeda.js";
import { addLink } from "./links.js";

/** The folder a new session of this type and name gets inside parent. */
export function newFolder(type, name, parent) {
  const naming = type.folder.naming ?? "name";
  const leaf = naming === "slug" ? slug(name) : naming === "date-slug" ? `${today()}-${slug(name)}` : folderName(name);
  return leaf && !/^\d{4}-\d{2}-\d{2}-$/.test(leaf) ? join(expand(parent), leaf) : null;
}

const exists = async (path) => (await exec("test", ["-e", path])).code === 0;
const isDir = async (path) => (await exec("test", ["-d", path])).code === 0;

/** `to` is relative to the session's folder ("../CLAUDE.md" is beside it). */
function target(folder, to) {
  let dir = folder, rest = to;
  while (rest.startsWith("../")) { dir = dirname(dir); rest = rest.slice(3); }
  return join(dir, rest);
}

async function must(cmd, args, opts) {
  const r = await exec(cmd, args, opts);
  if (r.code !== 0) throw new Error(`${cmd} ${args.join(" ")}: ${(r.stderr || r.stdout).trim() || "exit " + r.code}`);
  return r;
}

/** plan: { type, mode: "new" | "existing", name, folder, ticked: Set<tab id>, task, spunOffFrom?: session }.
 *  step(text) reports progress. */
export async function createSession(cx, plan, step) {
  const { type, folder } = plan;
  const name = plan.name.trim() || basename(folder);

  if (plan.mode === "new") {
    if (await exists(folder)) throw new Error(`${folder} already exists: choose "Existing" to open it`);
    // EasyEDA makes its project folder itself (and refuses one that exists): first, then the rest beside it.
    if (type.folder.create === "easyeda") await createProject(folder, plan.task.trim() || name, step);
    step("Making the folder");
    await must("mkdir", ["-p", folder, ...(type.folder.dirs ?? []).map((d) => join(folder, d))]);
    if (type.folder.git) await must("git", ["init", "-q", "-b", "main"], { cwd: folder });
    const vars = {
      name, date: today(), folder, folder_windows: windowsPath(folder), project: slug(name),
      task: plan.task.trim(),
    };
    for (const f of type.folder.files ?? []) {
      const path = target(folder, f.to);
      if (await exists(path)) continue; // never overwrite: a ramble's shared CLAUDE.md is written once
      step(`Writing ${f.to.replace(/^(\.\.\/)+/, "")}`);
      await must("mkdir", ["-p", dirname(path)]);
      await writeTextFile(path, fill(await readTemplate(f.template), vars), null);
    }
  } else if (!(await isDir(folder))) {
    throw new Error(`${folder} is not a folder`);
  } else if (type.folder.create === "easyeda" && !(await findProject(folder))) {
    throw new Error(`${basename(folder)} has no EasyEDA project (.eprj3) in it`);
  }

  // Before the space opens, so Claude finds it when it starts.
  if (ticked("easyeda.mcp", plan) && !(await exists(join(folder, ".mcp.json")))) {
    step("Writing .mcp.json");
    await writeTextFile(join(folder, ".mcp.json"), mcpConfig(), null);
  }

  step("Saving the session");
  await recordSession({ folder, name, type: type.id });

  // Before the space opens, so RELATED.md and the hook already tell Claude where it came from.
  if (plan.spunOffFrom) {
    step(`Linking to ${plan.spunOffFrom.name}`);
    const problems = await addLink({ from: folder, to: plan.spunOffFrom.folder, type: "spun_off", note: plan.spinNote ?? "" });
    if (problems.length) throw new Error(problems.join("; "));
  }

  step("Opening the space");
  await openSpace(cx, plan, name);

  if (ticked("easyeda.open", plan)) {
    step("Opening EasyEDA");
    const project = await findProject(folder);
    if (project) await openWindow(project);
  }
}

/** Whether the tab (or action) with this action id is ticked. */
const ticked = (action, plan) => plan.type.tabs.some((t) => t.action === action && plan.ticked.has(t.id));

/** Shows a session's space, or opens it again with its type's usual tabs (a plain shell for others). */
export async function reopen(cx, session) {
  const open = spaces().find((s) => s.folder === session.folder);
  if (open) return run("space.select", { id: open.id });
  const type = (await loadTypes()).types.find((t) => t.id === session.type);
  if (!type) return run("space.new", { name: session.name, folder: session.folder, tab: "Shell" });
  const ticked = new Set(type.tabs.filter((t) => t.default && t.kind !== "later").map((t) => t.id));
  await createSession(cx, { type, mode: "existing", name: session.name, folder: session.folder, ticked, task: "" }, () => {});
}

async function openSpace(cx, plan, name) {
  const { type, folder, ticked } = plan;
  const tab = (kind) => type.tabs.find((t) => t.kind === kind && ticked.has(t.id));
  const agent = tab("agent");
  let task = agent ? fill(plan.task.trim() || type.task?.default || "", { name }) : "";
  const origin = plan.spunOffFrom;
  if (agent && origin) {
    const notes = origin.type === "ramble" ? `${origin.folder}/notes.md` : `${origin.folder}/CLAUDE.md`;
    task = [task, `This ${type.name.toLowerCase()} spun off from "${origin.name}" (${origin.folder}). `
      + `Read ${notes} first: the ideas and decisions behind it are there.`].filter(Boolean).join("\n\n");
  }

  const before = new Set(spaces().map((s) => s.id));
  run("space.new", {
    name, folder, tab: agent ? "Claude" : "Shell",
    ...(agent ? { argv: agent.argv ?? ["claude"] } : {}), ...(task ? { task } : {}),
  });
  const space = await waitFor(cx, () => spaces().find((s) => !before.has(s.id)));
  if (!space) throw new Error("the space didn't appear: look in the sidebar");
  const first = space.tabs[0]?.id;

  if (tab("kanban")) {
    run("tab.new", { space: space.id, name: "Kanban", mod: "kanban", props: { space: space.id }, focus: false });
    // The board keeps itself first once it runs; until it is shown, put it there.
    const board = await waitFor(cx, () => panes().find((p) => p.mod === "kanban" && spaces().find((s) => s.id === space.id)?.tabs.some((t) => t.id === p.tab)));
    if (board) run("tab.move", { id: board.tab, index: 1 });
  }
  if (tab("shell") && agent) run("tab.new", { space: space.id, name: "Shell", folder, focus: false });
  if (first) run("tab.select", { id: first });
  for (const t of type.tabs.filter((t) => t.kind === "mod" && ticked.has(t.id))) {
    await cx.sleep(300); // the selected tab must be the focused one before a mod opens beside it
    run("mod.open", { name: t.mod });
  }
}

async function waitFor(cx, find, ms = 6000) {
  for (const until = Date.now() + ms; Date.now() < until; await cx.sleep(100)) {
    const found = find();
    if (found) return found;
  }
  return null;
}
