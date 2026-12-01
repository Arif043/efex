// <ui-input value placeholder label type name autocomplete minlength step required>: one line of text. The slot
// "lead" takes an icon that stands before the words, as in a field to search with.
// <ui-text value placeholder label rows name required>: several lines of text, growing with what is written.
// Both fire "input" and "change"; Enter in a line fires "enter". check() says whether what stands in the
// field is allowed, and shows the browser's own words where it is not.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control, told } from "./tokens.js";

const fieldStyles = css`
  :host { display: inline-flex; min-width: 0; }
  /* The element hands its focus on to the field inside. A page that rings whatever has the keyboard would ring it too,
     a second frame around the line of the field: the field alone shows it, whatever the page says. */
  :host(:focus-visible), :host(:focus) { outline: none !important; }
  /* The field is the box; what is typed stands in it without a frame of its own. */
  .box { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; min-height: var(--ui-height); padding: 0 8px; border-radius: calc(var(--ui-radius) - 1px); color: var(--ui-muted);
    background: light-dark(#ffffff, rgb(255 255 255 / 0.07)); box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.22), rgb(255 255 255 / 0.2)), inset 0 1px 1px rgb(0 0 0 / 0.05); }
  /* A field that is typed in shows it with a thin line in the accent, not with the ring of a control: the caret is there too. */
  .box:focus-within { box-shadow: inset 0 0 0 1.5px var(--ui-accent); }
  input, textarea { font: inherit; color: var(--ui-ink); flex: 1; width: 100%; min-width: 0; padding: 0; border: 0; background: none; outline: none; align-self: stretch; }
  input:focus-visible, textarea:focus-visible { outline: none; }  /* stronger than the ring every widget starts from */
  textarea { padding-block: 6px; resize: vertical; field-sizing: content; line-height: 1.4; }
  ::placeholder { color: var(--ui-muted); opacity: 1; }
  input[type="search"]::-webkit-search-cancel-button { cursor: pointer; }
  @media (pointer: coarse) { .box { background: var(--ui-control); box-shadow: none; padding-inline: 12px; } textarea { padding-block: 10px; } }
  :host([disabled]) .box { opacity: 0.45; }`;

class Field extends LitElement {
  static properties = { value: {}, placeholder: {}, label: {}, name: { reflect: true }, required: { type: Boolean }, disabled: { type: Boolean, reflect: true } };
  static styles = [control, fieldStyles];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };  // focus() on the element reaches the field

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
  static properties = { ...Field.properties, type: {}, autocomplete: {}, minlength: { type: Number }, step: {} };

  render() {
    return html`<label class="box"><slot name="lead"></slot><input type=${this.type || "text"} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled} ?required=${this.required}
      autocomplete=${this.autocomplete || "off"} minlength=${this.minlength || nothing} step=${this.step || nothing}
      @input=${this.typed} @change=${this.typed} @keydown=${(event) => { if (event.key === "Enter") told(this, "enter"); }}></label>`;
  }
}

export class UiText extends Field {
  static properties = { ...Field.properties, rows: { type: Number } };
  static styles = [control, fieldStyles, css`:host { display: flex; }`];  // several lines take the width they are given

  render() {
    return html`<label class="box"><textarea rows=${this.rows || 3} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled} ?required=${this.required}
      @input=${this.typed} @change=${this.typed}></textarea></label>`;
  }
}

if (!customElements.get("ui-input")) customElements.define("ui-input", UiInput);
if (!customElements.get("ui-text")) customElements.define("ui-text", UiText);
