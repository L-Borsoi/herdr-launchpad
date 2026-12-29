// The session list: every folder Launchpad made or opened a space on, by type. A session is its
// folder, not a Herdr space: spaces come and go, the folder (and the links to it) stays.
// data/launchpad/sessions.json = { version: 1, sessions: [{ folder, name, type, created, opened }] }

import { exec, readTextFile, writeTextFile } from "herdr";
import { dataDir, join } from "./paths.js";

const FILE = () => join(dataDir(), "sessions.json");

export async function loadSessions() {
  const text = await readTextFile(FILE());
  const data = text ? JSON.parse(text) : { version: 1, sessions: [] };
  return { text, data };
}

/** Adds the session, or updates the one on that folder (name, type, when opened). */
export async function recordSession(entry) {
  await exec("mkdir", ["-p", dataDir()]);
  for (let attempt = 0; ; attempt++) {
    const { text, data } = await loadSessions();
    const now = new Date().toISOString();
    const old = data.sessions.find((s) => s.folder === entry.folder);
    if (old) Object.assign(old, entry, { opened: now });
    else data.sessions.push({ ...entry, created: now, opened: now });
    try {
      await writeTextFile(FILE(), JSON.stringify(data, null, 2) + "\n", text ?? null);
      return;
    } catch (e) {
      if (attempt >= 3) throw e; // someone else wrote it meanwhile: read again
    }
  }
}
