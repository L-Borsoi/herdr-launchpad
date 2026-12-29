// Space types: types/*.json, read at start. Adding a type is adding a file (and its templates).

import { exec, readTextFile } from "herdr";
import { join, modDir } from "./paths.js";

/** Every type, in `order`. Broken files are skipped and reported in `errors`. */
export async function loadTypes() {
  const dir = join(modDir(), "types"), errors = [];
  const ls = await exec("ls", ["-1", dir]);
  if (ls.code !== 0) return { types: [], errors: [`types: ${ls.stderr.trim() || "can't list " + dir}`] };
  const types = [];
  for (const file of ls.stdout.split("\n").filter((f) => f.endsWith(".json"))) {
    try {
      const type = JSON.parse((await readTextFile(join(dir, file))) ?? "");
      if (!type.id || !type.name || !type.folder || !Array.isArray(type.tabs)) throw new Error("needs id, name, folder and tabs");
      types.push(type);
    } catch (e) {
      errors.push(`${file}: ${e?.message ?? e}`);
    }
  }
  types.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  return { types, errors };
}

export async function readTemplate(name) {
  const text = await readTextFile(join(modDir(), `templates/${name}`));
  if (text == null) throw new Error(`no template ${name}`);
  return text;
}

/** {{key}} -> vars[key]; unknown keys become "". */
export const fill = (text, vars) => text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_m, key) => String(vars[key] ?? ""));
