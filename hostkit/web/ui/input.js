// <ui-input value placeholder label type name autocomplete minlength required>: one line of text.
// <ui-text value placeholder label rows name required>: several lines of text, growing with what is written.
// Both fire "input" and "change"; Enter in a line fires "enter". check() says whether what stands in the
// field is allowed, and shows the browser's own words where it is not.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const fieldStyles = css`
  :host { display: inline-flex; min-width: 0; }
  input, textarea { font: inherit; color: inherit; width: 100%; min-width: 0; min-height: var(--ui-height); padding: 0 8px; border: 0; border-radius: calc(var(--ui-radius) - 1px);
    background: light-dark(#ffffff, rgb(255 255 255 / 0.07)); box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.22), rgb(255 255 255 / 0.2)), inset 0 1px 1px rgb(0 0 0 / 0.05); }
  textarea { padding-block: 6px; resize: vertical; field-sizing: content; line-height: 1.4; }
  ::placeholder { color: var(--ui-muted); opacity: 1; }
  @media (pointer: coarse) { input, textarea { background: var(--ui-control); box-shadow: none; padding-inline: 12px; } textarea { padding-block: 10px; } }
  :disabled { opacity: 0.45; }`;

class Field extends LitElement {
  static properties = { value: {}, placeholder: {}, label: {}, name: { reflect: true }, required: { type: Boolean }, disabled: { type: Boolean } };
  static styles = [control, fieldStyles];

  constructor() {
    super();
    Object.assign(this, { value: "", placeholder: "", label: "" });
  }

  typed(event) {
    event.stopPropagation();  // the element itself says it, with its value already set
    this.value = event.target.value;
    told(this, event.type);
  }

  check() {
    return this.renderRoot.querySelector("input, textarea").reportValidity();
  }
}

export class UiInput extends Field {
  static properties = { ...Field.properties, type: {}, autocomplete: {}, minlength: { type: Number } };

  render() {
    return html`<input type=${this.type || "text"} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled} ?required=${this.required}
      autocomplete=${this.autocomplete || "off"} minlength=${this.minlength || nothing}
      @input=${this.typed} @change=${this.typed} @keydown=${(event) => { if (event.key === "Enter") told(this, "enter"); }}>`;
  }
}

export class UiText extends Field {
  static properties = { ...Field.properties, rows: { type: Number } };
  static styles = [control, fieldStyles, css`:host { display: flex; }`];  // several lines take the width they are given

  render() {
    return html`<textarea rows=${this.rows || 3} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled} ?required=${this.required}
      @input=${this.typed} @change=${this.typed}></textarea>`;
  }
}

if (!customElements.get("ui-input")) customElements.define("ui-input", UiInput);
if (!customElements.get("ui-text")) customElements.define("ui-text", UiText);
