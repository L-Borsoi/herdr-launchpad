// Launchpad: pre-configured spaces (Code project, Hardware project, Ramble) and, later, links
// between them. As a layout block it is the sidebar's row of buttons; as an overlay, the dialog.
//
// For agents (and tests): a tab with this mod and props {create: {...}} makes that session without
// the dialog, then closes itself. {type, name, mode?: "new" | "existing", folder?, parent?,
// tabs?: [tab ids], task?}. Without tabs, the type's defaults.
//   herdr-app do tab.new '{"name":"Launchpad","mod":"launchpad","props":{"create":{"type":"ramble","name":"solar car"}}}'

import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, notify, openOverlay, panes, props, run, theme } from "herdr";
import { NewSpace } from "./newspace.js";
import { loadTypes } from "./types.js";
import { createSession, newFolder } from "./create.js";
import { expand } from "./paths.js";

export const DIALOG = { kind: "dialog", width: 620, height: 640 };

export function openNewSpace() {
  openOverlay({ mod: "launchpad", ...DIALOG, props: { view: "new" } });
}

export default class Launchpad extends View {
  init(_props, cx) {
    const p = props() ?? {};
    // mod.open (the palette) opens the overlay mod.json describes: that is the dialog too.
    this.dialog = p.overlay ? new NewSpace(cx) : null;
    if (p.create && !checking()) this.runCreate(p.create, cx);
  }

  runCreate(spec, cx) {
    this.progress = "Starting";
    cx.spawn(async (cx) => {
      let error = null;
      try {
        const { types } = await loadTypes();
        const type = types.find((t) => t.id === spec.type);
        if (!type) throw new Error(`no type "${spec.type}" (have: ${types.map((t) => t.id).join(", ")})`);
        const mode = spec.mode ?? (spec.folder ? "existing" : "new");
        const folder = mode === "existing" ? expand(spec.folder ?? "")
          : spec.folder ? expand(spec.folder) : newFolder(type, spec.name ?? "", spec.parent ?? type.folder.parent);
        if (!folder) throw new Error("give a name, or a folder");
        const ticked = new Set(spec.tabs ?? type.tabs.filter((t) => t.default && t.kind !== "later").map((t) => t.id));
        await createSession(cx, { type, mode, name: spec.name ?? "", folder, ticked, task: spec.task ?? "" },
          (text) => { this.progress = text; cx.notify(); });
      } catch (e) {
        error = String(e?.message ?? e);
        notify({ title: "Launchpad", body: error, level: "error" });
      }
      // This tab was only the messenger.
      const own = panes().find((p) => p.mod === "launchpad");
      if (own) run("tab.close", { id: own.tab });
      this.progress = error ?? "Done";
      cx.notify();
    });
  }

  render(cx) {
    if (this.dialog) return this.dialog.render(cx);
    const t = theme();
    if (props()?.create) {
      return v_flex().size_full().p(18).bg(t.background).text_color(t.muted).text_size(13)
        .child(div().child(`Launchpad: ${this.progress ?? ""}…`));
    }
    const button = (id, text, onClick) => h_flex().id(id).flex_1().h(26).px(10).gap(6).items_center()
      .justify_center().rounded(7).border_1().border_color(t.border).bg(t.raised).text_size(12)
      .text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click(onClick).child(text);
    return h_flex().id("launchpad-side").size_full().px(10).gap(6).items_center().bg(t.chrome)
      .child(button("new", "+ New space", () => openNewSpace()));
  }
}
