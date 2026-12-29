// Links between sessions: kept in the session list (sessions.json "links"), and written out as RELATED.md
// in each linked folder, with a pointer to it in that folder's CLAUDE.md when asked.
// A link reads from its "from" end: from "Depends on" to; to "Is needed by" from.

import { exec, readTextFile, writeTextFile } from "herdr";
import { basename, join, modDir } from "./paths.js";
import { loadSessions, saveSessions } from "./registry.js";

export const MARK = "<!-- Written by Launchpad";
const POINTER_MARK = "RELATED.md";

export async function loadRelations() {
  return JSON.parse((await readTextFile(join(modDir(), "relations.json"))) ?? "{}");
}

/** The ways one session can relate to another, as the person picks them: one per direction. */
export function choices(relations) {
  const out = [];
  for (const [type, r] of Object.entries(relations)) {
    out.push({ type, reverse: false, phrase: r.from.phrase });
    if (!r.symmetric && r.to) out.push({ type, reverse: true, phrase: r.to.phrase });
  }
  return out;
}

/** How a link reads from one of its ends. */
export function side(relations, link, folder) {
  const r = relations[link.type];
  const fromHere = link.from === folder;
  const view = fromHere || r?.symmetric ? r?.from : r?.to;
  return { other: fromHere ? link.to : link.from, phrase: view?.phrase ?? link.type, meaning: view?.meaning ?? "" };
}

export const linksOf = (data, folder) => (data.links ?? []).filter((l) => l.from === folder || l.to === folder);

/** Adds a link (from, to, type, note) and rewrites both folders' RELATED.md. */
export async function addLink(link, { pointer = true } = {}) {
  if (link.from === link.to) throw new Error("a session can't be linked to itself");
  const relations = await loadRelations();
  if (!relations[link.type]) throw new Error(`no link type "${link.type}"`);
  await saveSessions((data) => {
    for (const f of [link.from, link.to]) {
      if (!data.sessions.some((s) => s.folder === f)) {
        data.sessions.push({ folder: f, name: basename(f), type: "folder", created: new Date().toISOString() });
      }
    }
    data.links = (data.links ?? []).filter((l) => !samePair(l, link));
    data.links.push({ from: link.from, to: link.to, type: link.type, note: (link.note ?? "").trim(), created: new Date().toISOString() });
  });
  return writeBoth([link.from, link.to], relations, pointer);
}

export async function removeLink(link) {
  const relations = await loadRelations();
  await saveSessions((data) => {
    data.links = (data.links ?? []).filter((l) => !(l.from === link.from && l.to === link.to && l.type === link.type));
  });
  return writeBoth([link.from, link.to], relations, false);
}

const samePair = (a, b) => (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from);

/** Rewrites RELATED.md in each folder; returns the problems (a folder that's gone, a hand-made RELATED.md). */
async function writeBoth(folders, relations, pointer) {
  const { data } = await loadSessions();
  const problems = [];
  for (const folder of folders) {
    try {
      await writeRelated(folder, data, relations);
      if (pointer && linksOf(data, folder).length) await addPointer(folder);
    } catch (e) {
      problems.push(`${basename(folder)}: ${e?.message ?? e}`);
    }
  }
  return problems;
}

const exists = async (path) => (await exec("test", ["-e", path])).code === 0;

async function writeRelated(folder, data, relations) {
  if (!(await exists(folder))) throw new Error("folder not found");
  const path = join(folder, "RELATED.md");
  const old = await readTextFile(path);
  if (old != null && !old.includes(MARK)) throw new Error("has a RELATED.md Launchpad didn't write: left alone");
  const links = linksOf(data, folder);
  if (!links.length) {
    if (old != null) await exec("rm", ["-f", path]);
    return;
  }
  const sections = [];
  for (const link of links) {
    const s = side(relations, link, folder);
    const other = data.sessions.find((x) => x.folder === s.other);
    const guides = [];
    for (const f of ["CLAUDE.md", "notes.md", "RELATED.md"]) if (await exists(join(s.other, f))) guides.push(`\`${f}\``);
    sections.push([
      `## ${s.phrase}: ${other?.name ?? basename(s.other)}`,
      "",
      `- **Where:** \`${s.other}\`${other?.type && other.type !== "folder" ? ` (${typeName(other.type)})` : ""}`,
      `- **What it means:** ${s.meaning}`,
      link.note ? `- **Note:** ${link.note}` : null,
      guides.length ? `- **Start with:** its ${guides.join(", ")}` : null,
      `- Linked ${link.created.slice(0, 10)}`,
    ].filter((x) => x != null).join("\n"));
  }
  const text = [
    "# Related sessions",
    "",
    `${MARK} from its link list. Change links with Launchpad's Links button, not here: this file is rewritten. -->`,
    "",
    "Other sessions (projects, rambles) linked to this one, and how they relate. Read the parts that matter",
    "for the task at hand; when a task touches something a linked session owns, check there instead of guessing.",
    "",
    sections.join("\n\n"),
    "",
  ].join("\n");
  if (text !== old) await writeTextFile(path, crlfLike(old, text), old);
}

const TYPE_NAMES = { code: "Code project", hardware: "Hardware project", ramble: "Ramble" };
const typeName = (id) => TYPE_NAMES[id] ?? id;

/** One short section in the folder's CLAUDE.md pointing at RELATED.md, if it has a CLAUDE.md without one. */
async function addPointer(folder) {
  const path = join(folder, "CLAUDE.md");
  const text = await readTextFile(path);
  if (text == null || text.includes(POINTER_MARK)) return;
  const eol = text.includes("\r\n") ? "\r\n" : "\n"; // only the added lines follow the file's endings
  const block = [
    "## Related sessions",
    "",
    "Projects and rambles linked to this one, and how, are listed in [RELATED.md](RELATED.md) (written by",
    "Launchpad). Read it at the start of a session; when a task touches something a linked project owns,",
    "check there instead of guessing.",
  ].join(eol);
  await writeTextFile(path, text.replace(/\s*$/, "") + eol + eol + block + eol, text);
}

/** Keeps a file's line endings: CRLF files (Windows checkouts) get CRLF additions. */
const crlfLike = (old, text) => (old?.includes("\r\n") ? text.replace(/\r?\n/g, "\r\n") : text);
