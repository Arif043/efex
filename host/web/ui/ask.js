// sure(from, question, { detail, yes, no, bad }): asks before something that cannot be taken back, in a sheet of
// this design system instead of the browser's own box. Resolves to true for yes, to false for no, for Escape and
// for a touch beside the sheet. from: an element of the page that asks; the sheet lies where it wears that
// page's colours. yes, no: the words on the two buttons, in the language of the page. bad: yes takes something away.
import "./button.js";
import "./sheet.js";

function button(slot, text, kind, chosen) {
  const made = Object.assign(document.createElement("ui-button"), { textContent: text, slot });
  if (kind) made.setAttribute("kind", kind);
  made.addEventListener("click", chosen);
  return made;
}

export function sure(from, question, { detail = "", yes = "OK", no = "Cancel", bad = false } = {}) {
  return new Promise((resolve) => {
    const sheet = Object.assign(document.createElement("ui-sheet"), { heading: question, open: true, narrow: true });
    const done = (answer) => { sheet.remove(); resolve(answer); };  // resolved once: a second answer changes nothing
    if (detail) sheet.append(Object.assign(document.createElement("p"), { textContent: detail, style: "margin: 0; color: var(--ui-muted); white-space: pre-line;" }));
    sheet.append(button("start", no, "", () => done(false)), button("end", yes, bad ? "bad" : "filled", () => done(true)));
    sheet.addEventListener("close", () => done(false));
    const root = from.shadowRoot || from.getRootNode();  // inside the element that asks, or beside it where it has no room of its own
    (root instanceof ShadowRoot ? root : document.body).append(sheet);
  });
}
