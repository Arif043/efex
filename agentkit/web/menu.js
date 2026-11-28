// The menu that opens under a button: one place for "new …" instead of a button per kind.
import { h, layer } from "./dom.js";

function place(box, anchor) {
  const rect = anchor.getBoundingClientRect();
  box.style.top = `${Math.min(rect.bottom + 6, innerHeight - box.offsetHeight - 8)}px`;
  const wanted = rect.left < innerWidth / 2 ? rect.left : rect.right - box.offsetWidth;  // grows away from the edge
  box.style.left = `${Math.max(8, Math.min(wanted, innerWidth - box.offsetWidth - 8))}px`;
}

function entry(item, close) {
  const [text, action, more = {}] = item;
  return h("button", { role: more.checked === undefined ? "menuitem" : "menuitemradio", disabled: more.disabled,
    "aria-checked": more.checked === undefined ? null : String(more.checked), onclick: () => { close(); action(); } },
  more.checked === undefined ? null : h("span", { class: "chosen" }, more.checked ? "✓" : ""),
  h("span", null, text, more.detail ? h("small", null, more.detail) : null));
}

// items: [label, action, { detail, checked, disabled }]. Closes on a choice, a click elsewhere or Escape.
export function openMenu(anchor, items) {
  const close = () => {
    box.remove();
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", escape, true);
    anchor.setAttribute("aria-expanded", "false");
  };
  const outside = (event) => { if (!event.composedPath().includes(box)) close(); };
  const escape = (event) => { if (event.key === "Escape") { close(); anchor.focus(); } };
  const box = h("div", { class: "menu", role: "menu" }, items.map((item) => entry(item, close)));
  layer(anchor).append(box);
  place(box, anchor);
  anchor.setAttribute("aria-expanded", "true");
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", escape, true);
  box.querySelector("button:not(:disabled)")?.focus();
}
