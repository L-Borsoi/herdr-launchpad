// EasyEDA Pro, driven through its CLI (a Windows program, run from WSL by its full path: Herdr's service
// has no Windows folders on its PATH). Paths given to it are Windows paths with forward slashes.
//
// EasyEDA makes a project only as <one of its project roots>/<name>/<name>.eprj3, and refuses a folder
// that already exists: a Hardware session's folder IS that project folder, made by EasyEDA first, with
// Launchpad's files and git added beside the project after.

import { exec } from "herdr";
import { basename, dirname, join } from "./paths.js";

export const EXE = "/mnt/c/Program Files/easyeda-pro/easyeda-pro.exe";

const winPath = async (path) => {
  const r = await exec("wslpath", ["-m", path]);
  if (r.code !== 0) throw new Error(`wslpath ${path}: ${r.stderr.trim()}`);
  return r.stdout.trim();
};

/** Runs the CLI and returns its JSON reply's value; throws with EasyEDA's message when ok is false. */
async function cli(args, what) {
  const r = await exec(EXE, args, { cwd: "/mnt/c" });
  const line = (r.stdout || "").trim().split("\n").filter((l) => l.startsWith("{")).at(-1);
  let reply = null;
  try { reply = line ? JSON.parse(line) : null; } catch { /* reported below */ }
  if (!reply) {
    const why = (r.stderr || r.stdout || "").trim().split("\n").at(-1) || `exit ${r.code}`;
    throw new Error(`EasyEDA ${what}: ${why}`);
  }
  if (!reply.ok) throw new Error(`EasyEDA ${what}: ${reply.error?.message ?? JSON.stringify(reply.error ?? reply)}`);
  return reply.value;
}

// Runs inside the editor (an async function body; arguments in __CLI__.args). Single quotes only.
const CREATE = `
const a = __CLI__.args;
const norm = (p) => String(p).replace(/\\\\/g, '/').replace(/\\/+$/, '').toLowerCase();
const roots = (await eda.sys_FileSystem.getProjectsPaths()) ?? [];
const root = roots.find((r) => norm(r) === norm(a.root));
if (!root) throw new Error(a.root + ' is not one of EasyEDA project folders (' + roots.join(', ') + ')');
const uuid = await eda.dmt_Project.createProject(a.name, a.name, root === roots[0] ? undefined : root,
  undefined, a.description, undefined, EDMT_ProjectFileFormat.EPRJ3);
if (!uuid) throw new Error('EasyEDA did not create the project ' + a.name);
await eda.dmt_Project.openProject(uuid);
await eda.dmt_Project.waitForReady();
return { uuid };
`;

/** Has EasyEDA create the project <folder>/<basename>.eprj3 (with its first schematic and PCB). */
export async function createProject(folder, description, step) {
  const name = basename(folder);
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`EasyEDA project names take a-z, 0-9 and hyphens only: "${name}"`);
  step("Starting EasyEDA");
  const session = (await cli(["open", "--headless", "true"], "open")).sessionId;
  try {
    step("Creating the EasyEDA project");
    const args = JSON.stringify({ name, root: await winPath(dirname(folder)), description });
    await cli(["invoke", "--session", String(session), "--code", CREATE, "--args", args, "--timeout", "120000"], "create project");
  } finally {
    await exec(EXE, ["session", "close", "--session", String(session), "--destroy"], { cwd: "/mnt/c" }).catch(() => null);
  }
  const project = join(folder, `${name}.eprj3`);
  if ((await exec("test", ["-f", project])).code !== 0) throw new Error(`EasyEDA reported success but ${project} is missing`);
  return project;
}

/** The project file in a folder (the one named after it first), or null. */
export async function findProject(folder) {
  const r = await exec("find", [folder, "-maxdepth", "1", "-name", "*.eprj3", "-type", "f"]);
  const all = r.stdout.trim().split("\n").filter(Boolean).sort();
  return all.find((p) => basename(p) === `${basename(folder)}.eprj3`) ?? all[0] ?? null;
}

/** Opens the project in a visible EasyEDA window, for the person (reuses one already showing it). */
export async function openWindow(project) {
  const path = await winPath(project);
  const open = (await cli(["session", "list"], "session list")) ?? [];
  const same = open.find((s) => String(s.path ?? "").toLowerCase() === path.toLowerCase() && s.status === "alive" && !s.headless);
  if (same) return cli(["activate"], "activate");
  return cli(["open", "--path", path, "--no-headless"], "open");
}

/** Project MCP config: Claude Code started in the folder offers EasyEDA's MCP server (asks once). */
export function mcpConfig() {
  return JSON.stringify({ mcpServers: { easyeda: { command: EXE, args: ["--mcp", "stdio"] } } }, null, 2) + "\n";
}
