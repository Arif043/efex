// <ui-drop label disabled>: a place that takes files dropped onto it, as a folder of the Files app. What the element
// holds stands in it and is laid out by the element's own display, as if the element were not there. While files
// are dragged over it, it says so: a dashed line around it and "label" in its middle ("Drop to add"), and it carries
// the attribute "over". Dropped, they are in "files" and it fires "files". What is dragged inside a page (a card to
// another column) is not a file and passes it by.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const carriesFiles = (event) => [...(event.dataTransfer?.types || [])].includes("Files");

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
    this.addEventListener("dragleave", () => this.left());
    this.addEventListener("drop", (event) => this.dropped(event));
  }

  entered(event) {
    if (this.disabled || !carriesFiles(event)) return;
    event.preventDefault();
    this.inside += 1;
    this.over = true;
  }

  hover(event) {
    if (this.disabled || !carriesFiles(event)) return;
    event.preventDefault();  // only then may the files be dropped here
    event.dataTransfer.dropEffect = "copy";
  }

  left() {
    if (!this.over) return;
    this.inside = Math.max(0, this.inside - 1);
    if (!this.inside) this.over = false;
  }

  dropped(event) {
    if (this.disabled || !carriesFiles(event)) return;
    event.preventDefault();
    this.inside = 0;
    this.over = false;
    this.files = [...event.dataTransfer.files];
    if (this.files.length) told(this, "files");
  }

  render() {
    return html`<slot></slot><div class="over" aria-hidden="true">${this.label}</div>`;
  }
}

if (!customElements.get("ui-drop")) customElements.define("ui-drop", UiDrop);
