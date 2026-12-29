// Small shared pieces of the dialogs, in the theme's colors.

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { Input } from "gpui-base";

export const label = (t, text) => div().text_size(11.5).text_color(t.dim).child(text);

export const field = (t, id, state, extra) => h_flex().id(id).h(34).px(10).gap(8).items_center().rounded(8).border_1()
  .border_color(t.input).bg(t.background)
  .child(Input.new(state).flex_1().h_full().text_size(13).text_color(t.foreground))
  .when(Boolean(extra), (el) => el.child(extra));

export const button = (t, id, text, primary, onClick, disabled = false) => h_flex().id(id).h(32).px(14).items_center()
  .rounded(8).border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
  .text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5)
  .opacity(disabled ? 0.5 : 1).cursor_pointer().hover((s) => s.opacity(disabled ? 0.5 : 0.88))
  .on_click((e, cx) => { if (!disabled) onClick(e, cx); }).child(text);

export const small = (t, id, text, onClick) => div().id(id).px(8).py(2).rounded(6).text_size(11.5).text_color(t.muted)
  .cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(onClick).child(text);

export const pill = (t, id, text, on, onClick) => div().id(id).px(10).py(4).rounded(7).text_size(12)
  .border_1().border_color(on ? t.accent : t.border).bg(on ? t.selected : t.raised)
  .text_color(on ? t.foreground : t.muted).cursor_pointer().on_click(onClick).child(text);

export const checkbox = (t, id, text, on, onClick) => h_flex().id(id).gap(8).items_center().py(3).cursor_pointer()
  .on_click(onClick)
  .child(h_flex().w(16).h(16).rounded(4).border_1().items_center().justify_center()
    .border_color(on ? t.accent : t.input).bg(on ? t.accent : t.background)
    .text_size(11).text_color(t.accent_foreground).child(on ? "✓" : ""))
  .child(div().text_size(12.5).text_color(t.foreground).child(text));
