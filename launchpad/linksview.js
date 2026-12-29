// The "Links" dialog: pick a session, see what it's linked to, add or remove links.

import { div } from "gpui-kit";
import { v_flex, h_flex, InputState } from "gpui-base";
import { closeOverlay, notify, pickFolder, props, theme } from "herdr";
import { basename, guest, tilde } from "./paths.js";
import { loadSessions, shownSession } from "./registry.js";
import { reopen } from "./create.js";
import { addLink, choices, linksOf, loadRelations, removeLink, side } from "./links.js";
import { button, checkbox, field, label, pill, small } from "./ui.js";

const TYPE_TAG = { code: "code", hardware: "hw", ramble: "ramble", folder: "folder" };
/** Packs the choices in rows of at most n, keeping both directions of a link type in one row. */
const rows = (items, n) => {
  const out = [];
  const types = [...new Set(items.map((x) => x.choice.type))];
  for (const group of types.map((ty) => items.filter((x) => x.choice.type === ty))) {
    const last = out.at(-1);
    if (last && last.length + group.length <= n) last.push(...group);
    else out.push([...group]);
  }
  return out.map((r) => r.map((x) => x.el));
};

export class Links {
  constructor(cx) {
    this.sessions = [];
    this.links = [];
    this.relations = {};
    this.choice = null;
    this.target = null;
    this.pointer = true;
    this.busy = false;
    this.message = null;
    this.note = InputState.new({ placeholder: "What connects them, e.g. \"pinout and connectors\" (optional)" });
    cx.spawn(async (cx) => {
      try {
        this.relations = await loadRelations();
        this.choice = choices(this.relations)[0] ?? null;
        await this.reload();
        this.current = this.current ?? this.guessCurrent();
      } catch (e) {
        this.message = { error: true, text: String(e?.message ?? e) };
      }
      cx.notify();
    });
  }

  async reload() {
    const { data } = await loadSessions();
    this.sessions = [...data.sessions].sort((a, b) => (b.opened ?? b.created ?? "").localeCompare(a.opened ?? a.created ?? ""));
    this.links = data.links;
  }

  guessCurrent() { return shownSession(this.sessions)?.folder ?? this.sessions[0]?.folder ?? null; }

  name(folder) { return this.sessions.find((s) => s.folder === folder)?.name ?? basename(folder); }

  close() { closeOverlay(props().overlay); }

  run(cx, work, done) {
    this.busy = true;
    this.message = null;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const problems = await work();
        await this.reload();
        this.message = problems?.length ? { error: true, text: problems.join("; ") } : done ? { text: done } : null;
      } catch (e) {
        this.message = { error: true, text: String(e?.message ?? e) };
      }
      this.busy = false;
      cx.notify();
    });
  }

  add(cx) {
    if (!this.current || !this.target || !this.choice || this.busy) return;
    const [from, to] = this.choice.reverse ? [this.target, this.current] : [this.current, this.target];
    const note = this.note.value();
    this.run(cx, () => addLink({ from, to, type: this.choice.type, note }, { pointer: this.pointer }),
      `Linked: ${this.name(this.current)} ${this.choice.phrase.toLowerCase()} ${this.name(this.target)}`);
    this.note.set_value("");
    this.target = null;
  }

  browseTarget(cx) {
    cx.spawn(async (cx) => {
      const picked = await pickFolder({ prompt: "Link" }).catch(() => null);
      if (picked) this.target = guest(picked);
      cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    const tag = (type) => div().px(5).rounded(4).bg(t.raised).text_size(10.5).text_color(t.dim).child(TYPE_TAG[type] ?? type);
    const row = (id, s, on, onClick) => h_flex().id(id).px(8).py(5).gap(6).items_center().rounded(7)
      .bg(on ? t.selected : t.popover).cursor_pointer().hover((st) => st.bg(on ? t.selected : t.hover)).on_click(onClick)
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(on ? t.foreground : t.muted).child(s.name))
      .child(tag(s.type));

    const left = v_flex().id("lp-sessions").w(220).flex_none().gap(2).overflow_y_scrollbar()
      .child(label(t, "Session"))
      .children(this.sessions.map((s, i) => row(`s-${i}`, s, s.folder === this.current, (_e, cx) => {
        this.current = s.folder;
        this.target = null;
        this.message = null;
        cx.notify();
      })));

    const cur = this.current;
    const mine = cur ? linksOf({ links: this.links }, cur) : [];
    const existing = mine.length ? mine.map((l, i) => {
      const s = side(this.relations, l, cur);
      return h_flex().id(`l-${i}`).gap(8).items_start().py(5).px(8).rounded(7).bg(t.raised)
        .child(v_flex().flex_1().min_w(0).gap(1)
          .child(div().text_size(12.5).text_color(t.foreground).child(`${s.phrase}: ${this.name(s.other)}`))
          .when(Boolean(l.note), (el) => el.child(div().text_size(11.5).text_color(t.muted).child(l.note))))
        .child(small(t, `open-${i}`, "Open", (_e, cx) => {
          const other = this.sessions.find((x) => x.folder === s.other) ?? { folder: s.other, name: this.name(s.other), type: "folder" };
          this.close();
          cx.spawn(async (cx) => reopen(cx, other).catch((e) => notify({ title: "Launchpad", body: String(e?.message ?? e), level: "error" })));
        }))
        .child(small(t, `rm-${i}`, "Remove", (_e, cx) => this.run(cx, () => removeLink(l), "Link removed")));
    }) : [div().text_size(12).text_color(t.dim).child("No links yet.")];

    const others = this.sessions.filter((s) => s.folder !== cur);
    const targetIsOther = this.target && !others.some((s) => s.folder === this.target);
    const right = v_flex().id("lp-links").flex_1().min_w(0).gap(10).overflow_y_scrollbar()
      .child(!cur ? div().text_color(t.muted).child("No sessions yet: make one with + New space.") : v_flex().gap(10)
        .child(v_flex().gap(4).child(label(t, `${this.name(cur)}: ${tilde(cur)}`)).children(existing))
        .child(div().h(1).bg(t.border))
        .child(label(t, "Add a link: this session…"))
        .child(v_flex().gap(6).children(rows(choices(this.relations).map((c, i) => ({ choice: c, el:
          pill(t, `c-${i}`, c.phrase, this.choice?.type === c.type && this.choice?.reverse === c.reverse,
            (_e, cx) => { this.choice = c; cx.notify(); }) })), 3).map((r) => h_flex().gap(6).children(r))))
        .child(v_flex().gap(2).children(others.map((s, i) => row(`t-${i}`, s, s.folder === this.target,
          (_e, cx) => { this.target = s.folder; cx.notify(); }))))
        .child(h_flex().gap(8).items_center()
          .child(small(t, "other", "Another folder…", (_e, cx) => this.browseTarget(cx)))
          .when(Boolean(targetIsOther), (el) => el.child(div().text_size(11.5).text_color(t.muted).child(tilde(this.target)))))
        .child(field(t, "note", this.note))
        .child(checkbox(t, "pointer", "Point each folder's CLAUDE.md at RELATED.md", this.pointer,
          (_e, cx) => { this.pointer = !this.pointer; cx.notify(); })));

    const ready = Boolean(cur && this.target && this.choice) && !this.busy;
    return v_flex().id("launchpad-links").size_full().bg(t.popover).text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        this.close();
        cx.stop_propagation();
      })
      .child(h_flex().flex_none().px(18).pt(16).pb(10).items_center()
        .child(div().flex_1().text_size(15).font_semibold().child("Links"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(h_flex().flex_1().min_h(0).px(18).gap(16).child(left).child(div().w(1).h_full().bg(t.border)).child(right))
      .child(h_flex().flex_none().px(18).pt(10).pb(16).gap(8).items_center().border_t_1().border_color(t.border)
        .child(div().flex_1().text_size(12).text_color(this.message?.error ? t.blocked : t.muted)
          .child(this.busy ? "Writing…" : this.message?.text ?? (ready ? `${this.name(cur)} ${this.choice.phrase.toLowerCase()} ${this.name(this.target)}` : "")))
        .child(button(t, "close", "Close", false, () => this.close()))
        .child(button(t, "add", "Add link", true, (_e, cx) => this.add(cx), !ready)));
  }
}
