// The session list: every folder Launchpad made or opened a space on, by type, and the links between
// them. A session is its folder, not a Herdr space: spaces come and go, the folder (and its links) stays.
// data/launchpad/sessions.json = { version: 1, sessions: [{ folder, name, type, created, opened }],
//   links: [{ from, to, type, note, created }] }

import { exec, focused, readTextFile, spaces, writeTextFile } from "herdr";
import { dataDir, join } from "./paths.js";

const FILE = () => join(dataDir(), "sessions.json");

export async function loadSessions() {
  const text = await readTextFile(FILE());
  const data = text ? JSON.parse(text) : { version: 1, sessions: [] };
  data.sessions ??= [];
  data.links ??= [];
  return { text, data };
}

/** Reads the list, lets change(data) edit it, writes it back; retried if someone else wrote it meanwhile. */
export async function saveSessions(change) {
  await exec("mkdir", ["-p", dataDir()]);
  for (let attempt = 0; ; attempt++) {
    const { text, data } = await loadSessions();
    change(data);
    try {
      await writeTextFile(FILE(), JSON.stringify(data, null, 2) + "\n", text ?? null);
      return data;
    } catch (e) {
      if (attempt >= 3) throw e;
    }
  }
}

/** The session that holds folder (the deepest registered folder containing it), or null. */
export function sessionAt(sessions, folder) {
  if (!folder) return null;
  return sessions.filter((s) => folder === s.folder || folder.startsWith(s.folder + "/"))
    .sort((a, b) => b.folder.length - a.folder.length)[0] ?? null;
}

/** The session of what the person is looking at: the focused terminal's folder, else the shown space's. */
export function shownSession(sessions) {
  return sessionAt(sessions, focused()?.cwd) ?? sessionAt(sessions, spaces().find((s) => s.active)?.folder);
}

/** Adds the session, or updates the one on that folder (name, type, when opened). */
export function recordSession(entry) {
  return saveSessions((data) => {
    const now = new Date().toISOString();
    const old = data.sessions.find((s) => s.folder === entry.folder);
    if (old) Object.assign(old, entry, { opened: now });
    else data.sessions.push({ ...entry, created: now, opened: now });
  });
}
