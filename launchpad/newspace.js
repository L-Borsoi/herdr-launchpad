// The "New space" dialog: a type, a new or existing folder, the tabs to open, a first message.

import { div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { checking, closeOverlay, pickFolder, props, spaces, theme } from "herdr";
import { expand, guest, tilde } from "./paths.js";
import { loadTypes } from "./types.js";
import { loadSessions, shownSession } from "./registry.js";
import { createSession, newFolder } from "./create.js";

export class NewSpace {
  constructor(cx) {
    this.types = [];
    this.errors = [];
    this.sessions = [];
    this.mode = "new";
    this.ticked = new Set();
    this.busy = null;
    this.error = null;
    const input = (placeholder) => {
      const s = InputState.new({ placeholder });
      s.on("change", (_e, cx) => { this.error = null; cx.notify(); });
      return s;
    };
    this.name = input("Name");
    this.parent = input("Parent folder");
    this.existing = input("Folder to open");
    this.task = input("First message (optional)");
    this.name.focus();

    cx.spawn(async (cx) => {
      const { types, errors } = await loadTypes();
      this.types = types;
      this.errors = errors;
      if (types.length) this.choose(types[0]);
      if (!checking()) this.sessions = (await loadSessions().catch(() => null))?.data.sessions ?? [];
      // Made from a session's space: offer to link the new one back, ticked when that's a ramble.
      this.origin = checking() ? null : shownSession(this.sessions);
      this.spin = this.origin?.type === "ramble";
      cx.notify();
    });
  }

  get type() { return this.types.find((t) => t.id === this.typeId) ?? null; }

  choose(type) {
    this.typeId = type.id;
    this.mode = "new";
    this.ticked = new Set(type.tabs.filter((t) => t.default && t.kind !== "later").map((t) => t.id));
    this.parent.set_value(tilde(expand(type.folder.parent ?? "~")));
    this.error = null;
  }

  folder() {
    if (!this.type) return null;
    if (this.mode === "existing") return expand(this.existing.value()) || null;
    return newFolder(this.type, this.name.value(), this.parent.value());
  }

  /** Folders of this type opened before, then the spaces' folders, without repeats. */
  recent() {
    const seen = new Set(), out = [];
    const add = (folder, label) => {
      if (!folder || seen.has(folder)) return;
      seen.add(folder);
      out.push({ folder, label });
    };
    [...this.sessions].filter((s) => s.type === this.typeId).sort((a, b) => (b.opened ?? "").localeCompare(a.opened ?? ""))
      .forEach((s) => add(s.folder, s.name));
    spaces().filter((s) => !s.machine && s.folder).forEach((s) => add(s.folder, s.name));
    return out.slice(0, 8);
  }

  close() { closeOverlay(props().overlay); }

  browse(input, cx) {
    cx.spawn(async (cx) => {
      const picked = await pickFolder({ prompt: "Choose" }).catch(() => null);
      if (picked) input.set_value(tilde(guest(picked)));
      cx.notify();
    });
  }

  submit(cx) {
    const type = this.type, folder = this.folder();
    if (!type || this.busy) return;
    if (!folder) {
      this.error = this.mode === "new" ? `Give the ${(type.name_label ?? "name").toLowerCase()} first` : "Choose a folder";
      return cx.notify();
    }
    if (this.spin && this.origin?.folder === folder) {
      this.error = "That is the session it would spin off from";
      return cx.notify();
    }
    const plan = {
      type, mode: this.mode, name: this.name.value(), folder, ticked: this.ticked, task: this.task.value(),
      spunOffFrom: this.spin && this.origin ? this.origin : null,
    };
    this.busy = "Starting";
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        await createSession(cx, plan, (text) => { this.busy = text; cx.notify(); });
        this.close();
      } catch (e) {
        this.busy = null;
        this.error = String(e?.message ?? e);
        cx.notify();
      }
    });
  }

  render(cx) {
    const t = theme(), type = this.type;
    const label = (text) => div().text_size(11.5).text_color(t.dim).child(text);
    const field = (id, state, extra) => h_flex().id(id).h(34).px(10).gap(8).items_center().rounded(8).border_1()
      .border_color(t.input).bg(t.background)
      .child(Input.new(state).flex_1().h_full().text_size(13).text_color(t.foreground))
      .when(Boolean(extra), (el) => el.child(extra));
    const button = (id, text, primary, onClick, disabled = false) => h_flex().id(id).h(32).px(14).items_center()
      .rounded(8).border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
      .text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5)
      .opacity(disabled ? 0.5 : 1).cursor_pointer().hover((s) => s.opacity(disabled ? 0.5 : 0.88))
      .on_click((e, cx) => { if (!disabled) onClick(e, cx); }).child(text);
    const small = (id, text, onClick) => div().id(id).px(8).py(2).rounded(6).text_size(11.5).text_color(t.muted)
      .cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(onClick).child(text);

    const typeCard = (ty) => {
      const on = ty.id === this.typeId;
      return v_flex().id(`type-${ty.id}`).flex_1().min_w(0).px(10).py(8).gap(2).rounded(10).border_1()
        .border_color(on ? t.accent : t.border).bg(on ? t.selected : t.raised).cursor_pointer()
        .hover((s) => s.border_color(t.accent))
        .on_click((_e, cx) => { this.choose(ty); cx.notify(); })
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child(ty.name))
        .child(div().text_size(11.5).text_color(t.muted).child(ty.about ?? ""));
    };

    const modeTab = (mode, text) => div().id(`mode-${mode}`).px(12).py(5).rounded(7).text_size(12.5)
      .bg(this.mode === mode ? t.selected : t.raised).text_color(this.mode === mode ? t.foreground : t.muted)
      .cursor_pointer().on_click((_e, cx) => { this.mode = mode; this.error = null; cx.notify(); }).child(text);

    // A checkbox row: a tab of the type (ticked in this.ticked), or another option given on / toggle.
    const check = (tab, given, toggle) => {
      const later = tab.kind === "later", locked = tab.locked || later;
      const on = given ?? this.ticked.has(tab.id);
      return h_flex().id(`tab-${tab.id}`).gap(8).items_center().py(3).opacity(later ? 0.5 : 1)
        .when(!locked, (el) => el.cursor_pointer().on_click((_e, cx) => {
          if (toggle) toggle();
          else on ? this.ticked.delete(tab.id) : this.ticked.add(tab.id);
          cx.notify();
        }))
        .child(h_flex().w(16).h(16).rounded(4).border_1().items_center().justify_center()
          .border_color(on ? t.accent : t.input).bg(on ? t.accent : t.background)
          .text_size(11).text_color(t.accent_foreground).child(on ? "✓" : ""))
        .child(div().text_size(12.5).text_color(t.foreground).child(tab.label))
        .when(Boolean(tab.about), (el) => el.child(div().text_size(11.5).text_color(t.dim).child(tab.about)));
    };

    const folder = this.folder();
    const agentTicked = type?.tabs.some((tab) => tab.kind === "agent" && this.ticked.has(tab.id));
    const body = !type ? [div().text_color(t.muted).child(this.errors.join("\n") || "Loading types…")] : [
      h_flex().gap(8).children(this.types.map(typeCard)),
      type.folder.existing !== false
        ? h_flex().gap(6).child(modeTab("new", "New")).child(modeTab("existing", "Existing folder")) : null,
      v_flex().gap(4).child(label(this.mode === "new" ? (type.name_label ?? "Name") : "Space name (optional)"))
        .child(field("name", this.name)),
      ...(this.mode === "new" ? [
        v_flex().gap(4).child(label("Inside"))
          .child(field("parent", this.parent, small("browse-parent", "Browse…", (_e, cx) => this.browse(this.parent, cx)))),
        div().text_size(11.5).text_color(folder ? t.muted : t.dim)
          .child(folder ? `Creates ${tilde(folder)}` : "The folder is named after it."),
      ] : [
        v_flex().gap(4).child(label("Folder"))
          .child(field("existing", this.existing, small("browse-existing", "Browse…", (_e, cx) => this.browse(this.existing, cx)))),
        h_flex().gap(4).children(this.recent().map((r, i) => small(`recent-${i}`, r.label, (_e, cx) => {
          this.existing.set_value(tilde(r.folder));
          if (!this.name.value().trim()) this.name.set_value(r.label);
          cx.notify();
        }))),
      ]),
      this.origin ? v_flex().gap(2).child(label("Link"))
        .child(check({ id: "spin", label: `Spun off from ${this.origin.name}`,
          about: this.origin.type === "ramble" ? "links it back; Claude reads the ramble's notes first" : "links it back" },
          this.spin, () => { this.spin = !this.spin; })) : null,
      v_flex().gap(2).child(label("Open with")).children(type.tabs.map((tab) => check(tab))),
      agentTicked ? v_flex().gap(4).child(label("First message")).child(field("task", this.task))
        .when(Boolean(type.task?.placeholder), (el) => el.child(div().text_size(11.5).text_color(t.dim).child(type.task.placeholder))) : null,
    ].filter(Boolean);

    // Header and buttons stay put; the form between them scrolls when the window is short.
    return v_flex().id("launchpad-new").size_full().bg(t.popover).text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key === "escape") this.close();
        else if (e.key === "enter") this.submit(cx);
        else return;
        cx.stop_propagation();
      })
      .child(h_flex().flex_none().px(18).pt(16).pb(10).items_center()
        .child(div().flex_1().text_size(15).font_semibold().child("New space"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(v_flex().id("launchpad-form").flex_1().min_h(0).overflow_y_scrollbar().px(18).gap(12).children(body)
        .when(this.errors.length > 0 && Boolean(type), (el) => el.child(div().text_size(11.5).text_color(t.blocked)
          .child(`Skipped: ${this.errors.join("; ")}`))))
      .child(v_flex().flex_none().px(18).pt(10).pb(16).gap(6).border_t_1().border_color(t.border)
      .when(Boolean(this.error), (el) => el.child(div().text_size(12).text_color(t.blocked).child(this.error)))
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().text_size(12).text_color(t.muted).child(this.busy ? `${this.busy}…` : ""))
        .child(button("cancel", "Cancel", false, () => this.close()))
        .child(button("create", "Create", true, (_e, cx) => this.submit(cx), !type || Boolean(this.busy)))));
  }
}
