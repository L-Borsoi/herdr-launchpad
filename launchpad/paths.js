// Paths and names. Under Herdr's WSL mode, exec() and file access run in the distro, but appHome()
// and the system folder picker give Windows paths: everything here is turned into a Linux path first.

import { appHome, home, settings } from "herdr";

export const wsl = () => !!settings()?.wsl;

/** A path as programs in the distro see it: C:\x\y -> /mnt/c/x/y, \\wsl.localhost\<distro>\x -> /x. */
export function guest(path) {
  const p = String(path ?? "");
  if (!wsl()) return p;
  const unc = /^\\\\(?:wsl\.localhost|wsl\$)\\[^\\]+(\\.*)?$/i.exec(p);
  if (unc) return (unc[1] ?? "\\").replace(/\\/g, "/");
  const drive = /^([A-Za-z]):[\\/]?(.*)$/.exec(p);
  return drive ? `/mnt/${drive[1].toLowerCase()}/${drive[2].replace(/\\/g, "/")}`.replace(/\/+$/, "") || "/" : p;
}

/** The Windows form of a distro path, for Windows programs and for people: /mnt/c/x -> C:\x. */
export function windowsPath(path) {
  const m = /^\/mnt\/([a-z])(?:\/(.*))?$/.exec(path);
  if (m) return `${m[1].toUpperCase()}:\\${(m[2] ?? "").replace(/\//g, "\\")}`;
  const distro = settings()?.wsl;
  return distro ? `\\\\wsl.localhost\\${distro}${path.replace(/\//g, "\\")}` : path;
}

/** ~ and ~/x to the home folder; Windows paths to distro paths. */
export function expand(path) {
  const p = guest(String(path ?? "").trim());
  if (p === "~") return home();
  if (p.startsWith("~/")) return home() + p.slice(1);
  return p;
}

/** The home folder back to ~, for showing. */
export function tilde(path) {
  const h = home();
  return path === h ? "~" : path.startsWith(h + "/") ? "~" + path.slice(h.length) : path;
}

export const join = (dir, name) => `${dir.replace(/\/+$/, "")}/${name}`;
export const dirname = (path) => path.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";
export const basename = (path) => path.replace(/\/+$/, "").split("/").pop() ?? path;

/** a-z, 0-9 and hyphens: "ECU Board v2" -> "ecu-board-v2". */
export function slug(text) {
  return String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** A folder name as typed, minus what Windows or Linux refuse. */
export function folderName(text) {
  return String(text ?? "").trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/\s+/g, " ").replace(/[. ]+$/, "");
}

export function today() {
  const d = new Date(), two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Where the mod's own files are, as the distro sees them. */
export const modDir = () => join(guest(appHome()), "mods/launchpad");
/** Launchpad's data (the session list), in the app's data folder. */
export const dataDir = () => join(guest(appHome()), "data/launchpad");
