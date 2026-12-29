// Launchpad: pre-configured spaces (Code project, Hardware project, Ramble) and links between them.
// As a layout block it is the sidebar's row of buttons; as an overlay, one of the dialogs.
//
// For agents (and tests), a tab with this mod and one of these props does the job without a dialog,
// then closes itself:
//   {create: {type, name, mode?: "new" | "existing", folder?, parent?, tabs?: [tab ids], task?,
//             spun_off_from?: folder, note?}}
//     makes that session (without tabs: the type's defaults), linked back to spun_off_from;
//   {link: {from, to, type, note?, pointer?}}  links two folders (types: relations.json);
//   {unlink: {from, to, type}}                 removes a link.
//   herdr-app do tab.new '{"name":"Launchpad","mod":"launchpad","props":{"create":{"type":"ramble","name":"solar car"}}}'

import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, nextCommand, notify, openOverlay, panes, props, run, spaces, theme } from "herdr";
import { NewSpace } from "./newspace.js";
import { Links } from "./linksview.js";
import { loadTypes } from "./types.js";
import { createSession, newFolder } from "./create.js";
import { addLink, removeLink } from "./links.js";
import { expand, wsl } from "./paths.js";
import { loadSessions, recordSession } from "./registry.js";

export function openNewSpace() {
  openOverlay({ mod: "launchpad", kind: "dialog", width: 620, height: 640, props: { view: "new" } });
}

export function openLinks() {
  openOverlay({ mod: "launchpad", kind: "dialog", width: 760, height: 600, props: { view: "links" } });
}

// The Herdr Manager: one permanent space, on this repository, for work on Herdr itself (its CLAUDE.md
// says what belongs there). The button shows it, or makes it again at the top of the list if it was closed.
const MANAGER = { name: "Herdr Manager", windows: "C:\\Projetos\\herdr-launchpad", linux: "/mnt/c/Projetos/herdr-launchpad" };

export async function openManager(cx) {
  const folder = wsl() ? MANAGER.linux : MANAGER.windows;
  const open = spaces().find((s) => s.folder === folder) ?? spaces().find((s) => s.name === MANAGER.name);
  if (open) return run("space.select", { id: open.id });
  const before = new Set(spaces().map((s) => s.id));
  run("space.new", { name: MANAGER.name, folder, tab: "Claude", argv: ["claude"] });
  let space = null;
  for (let i = 0; i < 60 && !space; i++, await cx.sleep(100)) space = spaces().find((s) => !before.has(s.id));
  if (!space) return;
  run("space.move", { id: space.id, index: 1 });
  run("tab.new", { space: space.id, name: "Shell", folder, focus: false });
  await recordSession({ folder, name: MANAGER.name, type: "manager" });
}

export default class Launchpad extends View {
  init(_props, cx) {
    const p = props() ?? {};
    // mod.open (the palette) opens the overlay mod.json describes, without a view: New space.
    if (p.overlay) this.dialog = p.view === "links" ? new Links(cx) : new NewSpace(cx);
    if (checking()) return;
    // The sidebar copy takes the palette's and keys' "launchpad.new" / "launchpad.links".
    if (!p.overlay && !p.create && !p.link && !p.unlink) {
      cx.spawn(async (cx) => {
        for (;;) {
          const c = await nextCommand();
          if (c === "new") openNewSpace();
          else if (c === "links") openLinks();
          else if (c === "manager") await openManager(cx);
        }
      });
    }
    if (p.create) this.messenger(cx, (step) => this.create(p.create, cx, step));
    else if (p.link) this.messenger(cx, async () => {
      const problems = await addLink({ ...p.link, from: expand(p.link.from), to: expand(p.link.to) }, { pointer: p.link.pointer !== false });
      if (problems.length) throw new Error(problems.join("; "));
    });
    else if (p.unlink) this.messenger(cx, () => removeLink({ ...p.unlink, from: expand(p.unlink.from), to: expand(p.unlink.to) }));
  }

  /** Runs one job for an agent, reports a failure as a notification, then closes this tab. */
  messenger(cx, job) {
    this.progress = "Starting";
    cx.spawn(async (cx) => {
      let error = null;
      try {
        await job((text) => { this.progress = text; cx.notify(); });
      } catch (e) {
        error = String(e?.message ?? e);
        notify({ title: "Launchpad", body: error, level: "error" });
      }
      const own = panes().find((p) => p.mod === "launchpad");
      if (own) run("tab.close", { id: own.tab });
      this.progress = error ?? "Done";
      cx.notify();
    });
  }

  async create(spec, cx, step) {
    const { types } = await loadTypes();
    const type = types.find((t) => t.id === spec.type);
    if (!type) throw new Error(`no type "${spec.type}" (have: ${types.map((t) => t.id).join(", ")})`);
    const mode = spec.mode ?? (spec.folder ? "existing" : "new");
    const folder = mode === "existing" ? expand(spec.folder ?? "")
      : spec.folder ? expand(spec.folder) : newFolder(type, spec.name ?? "", spec.parent ?? type.folder.parent);
    if (!folder) throw new Error("give a name, or a folder");
    const ticked = new Set(spec.tabs ?? type.tabs.filter((t) => t.default && t.kind !== "later").map((t) => t.id));
    let spunOffFrom = null;
    if (spec.spun_off_from) {
      const from = expand(spec.spun_off_from);
      const { data } = await loadSessions();
      spunOffFrom = data.sessions.find((s) => s.folder === from) ?? { folder: from, name: from.split("/").pop(), type: "folder" };
    }
    await createSession(cx, { type, mode, name: spec.name ?? "", folder, ticked, task: spec.task ?? "",
      spunOffFrom, spinNote: spec.note ?? "" }, step);
  }

  render(cx) {
    if (this.dialog) return this.dialog.render(cx);
    const t = theme();
    const p = props() ?? {};
    if (p.create || p.link || p.unlink) {
      return v_flex().size_full().p(18).bg(t.background).text_color(t.muted).text_size(13)
        .child(div().child(`Launchpad: ${this.progress ?? ""}…`));
    }
    const button = (id, text, onClick, grow) => h_flex().id(id).when(grow, (el) => el.flex_1()).h(26).px(10).gap(6)
      .items_center().justify_center().rounded(7).border_1().border_color(t.border).bg(t.raised).text_size(12)
      .text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click(onClick).child(text);
    return h_flex().id("launchpad-side").size_full().px(10).gap(6).items_center().bg(t.chrome)
      .child(button("new", "+ New space", () => openNewSpace(), true))
      .child(button("links", "Links", () => openLinks(), false))
      .child(button("manager", "Manager", (_e, cx) => cx.spawn(async (cx) => openManager(cx)), false));
  }
}
