// <ui-drop label disabled>: a place that takes files dropped onto it, as a folder of the Files app. What the element
// holds stands in it and is laid out by the element's own display, as if the element were not there. While files
// are dragged over it, it says so: a dashed line around it and "label" in its middle ("Drop to add"), and it carries
// the attribute "over". Dropped, they are in "files" and it fires "files". A folder that is dropped brings every file
// in it and below it, each with "folder": where it lay, from the dropped folder down ("Fotos/2027"); a file dropped
// alone has "folder" "". Hidden files (".DS_Store") stay behind. What is dragged inside a page (a card to another
// column) is not a file and passes it by. An element inside with the attribute "data-drop" is a place of its own (a
// folder in a list): while files are over it, the element shows nothing and that place marks itself.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const carriesFiles = (event) => [...(event.dataTransfer?.types || [])].includes("Files");
const claimed = (event, host) => event.composedPath().some((element) => element !== host && element.hasAttribute?.("data-drop"));

// Everything in one entry of a drop: a file, or every file of a folder, read as far down as it goes.
async function read(entry, folder) {
  if (entry.name.startsWith(".")) return [];
  if (entry.isFile) return [await new Promise((done, failed) => entry.file(done, failed))].map((file) => Object.assign(file, { folder }));
  const reader = entry.createReader();
  const entries = [];
  for (let some = await new Promise((done, failed) => reader.readEntries(done, failed)); some.length;
    some = await new Promise((done, failed) => reader.readEntries(done, failed))) entries.push(...some);  // a large folder comes in parts
  const inner = [folder, entry.name].filter(Boolean).join("/");
  return (await Promise.all(entries.map((each) => read(each, inner)))).flat();
}

// The files of a drop, folders opened. Its entries must be taken while the drop event lasts; reading them may take
// longer. A browser without entries gives the files as they are.
export function droppedFiles(transfer) {
  const entries = [...(transfer.items || [])].map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return Promise.resolve([...transfer.files].map((file) => Object.assign(file, { folder: "" })));
  return Promise.all(entries.map((entry) => read(entry, ""))).then((all) => all.flat());
}

export class UiDrop extends LitElement {
  static properties = { label: {}, disabled: { type: Boolean, reflect: true }, over: { type: Boolean, reflect: true } };
  static styles = [control, css`
    :host { display: block; position: relative; }
    .over { position: absolute; inset: 8px; z-index: 5; display: none; place-items: center; padding: 16px; border-radius: calc(var(--ui-box) + 4px);
      border: 2px dashed var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 10%, color-mix(in srgb, var(--ui-group) 70%, transparent));
      color: var(--ui-accent); font-weight: 600; text-align: center; pointer-events: none; }
    :host([over]) .over { display: grid; }
    @media (prefers-reduced-motion: no-preference) {
      :host([over]) .over { animation: show 140ms ease-out; }
      @keyframes show { from { opacity: 0; scale: 0.98; } }
    }`];

  constructor() {
    super();
    Object.assign(this, { label: "", files: [] });
    this.inside = 0;  // how deep the dragged files are inside: dragenter and dragleave come from every element they cross
    this.addEventListener("dragenter", (event) => this.entered(event));
    this.addEventListener("dragover", (event) => this.hover(event));
    this.addEventListener("dragover", (event) => this.mark(event), { capture: true });  // a place inside may stop it from coming up
    this.addEventListener("dragleave", () => this.left());
    this.addEventListener("drop", (event) => this.dropped(event));
    this.addEventListener("drop", () => this.reset(), { capture: true });  // also when something inside takes the drop itself
  }

  reset() {
    this.inside = 0;
    this.over = false;
  }

  entered(event) {
    if (this.disabled || !carriesFiles(event)) return;
    event.preventDefault();
    this.inside += 1;
    this.mark(event);
  }

  // Shown only while the files are over no place of its own inside.
  mark(event) {
    if (this.disabled || !carriesFiles(event)) return;
    this.over = this.inside > 0 && !claimed(event, this);
  }

  hover(event) {
    if (this.disabled || !carriesFiles(event)) return;
    event.preventDefault();  // only then may the files be dropped here
    event.dataTransfer.dropEffect = "copy";
  }

  left() {
    this.inside = Math.max(0, this.inside - 1);
    if (!this.inside) this.over = false;
  }

  dropped(event) {
    if (this.disabled || !carriesFiles(event)) return;
    event.preventDefault();
    this.reset();
    droppedFiles(event.dataTransfer).then((files) => {
      this.files = files;
      if (files.length) told(this, "files");
    });
  }

  render() {
    return html`<slot></slot><div class="over" aria-hidden="true">${this.label}</div>`;
  }
}

if (!customElements.get("ui-drop")) customElements.define("ui-drop", UiDrop);
