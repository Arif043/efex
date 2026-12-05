// <ui-input value placeholder label type name autocomplete minlength step required>: one line of text. The slot
// "lead" takes an icon that stands before the words, as in a field to search with.
// <ui-text value placeholder label rows name required>: several lines of text, growing with what is written.
// Both fire "input" and "change"; Enter in a line fires "enter". check() says whether what stands in the
// field is allowed, and shows the browser's own words where it is not. A link to a note, [[Title]], is marked in
// both as it is typed (links.js), in every app alike.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { follow, linkLayer, linkStyles } from "./links.js";
import { control, told } from "./tokens.js";

const fieldStyles = css`
  :host { display: inline-flex; min-width: 0; }
  /* The element hands its focus on to the field inside. A page that rings whatever has the keyboard would ring it too,
     a second frame around the line of the field: the field alone shows it, whatever the page says. */
  :host(:focus-visible), :host(:focus) { outline: none !important; }
  /* The field is the box; what is typed stands in it without a frame of its own. It lies a little deeper than
     what is around it, with a hairline; under the pointer the line grows clearer. */
  .box { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; min-height: var(--ui-height); padding: 0 9px; border-radius: var(--ui-radius); color: var(--ui-muted);
    background: light-dark(rgb(118 118 128 / 0.07), rgb(255 255 255 / 0.06)); box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.16), rgb(255 255 255 / 0.16)); cursor: text; }
  /* A field that is typed in comes forward: its ground clears, a line in the accent goes around it and a soft ring beyond that. */
  .box:focus-within { background: light-dark(#ffffff, rgb(0 0 0 / 0.22));
    box-shadow: inset 0 0 0 1px var(--ui-accent), 0 0 0 3px color-mix(in srgb, var(--ui-accent) 24%, transparent); }
  @media (hover: hover) { .box:not(:focus-within):hover { box-shadow: inset 0 0 0 0.5px light-dark(rgb(0 0 0 / 0.3), rgb(255 255 255 / 0.3)); } }
  @media (prefers-reduced-motion: no-preference) { .box { transition: box-shadow 160ms ease, background-color 160ms ease; } }
  input, textarea { font: inherit; color: var(--ui-ink); flex: 1; width: 100%; min-width: 0; padding: 0; border: 0; background: none; outline: none; align-self: stretch; }
  input:focus-visible, textarea:focus-visible { outline: none; }  /* stronger than the ring every widget starts from */
  /* Several lines grow with what is written, up to a height from which they scroll; nothing is dragged to make room. */
  .ui-linked { flex: 1; align-self: stretch; }
  .ui-links { font: inherit; color: transparent; }
  textarea + .ui-links, .ui-links:has(+ textarea) { padding-block: 7px; line-height: 1.45; }
  textarea { padding-block: 7px; resize: none; field-sizing: content; line-height: 1.45; min-height: calc(var(--rows, 3) * 1.45em + 14px); max-height: 40dvh; }
  ::placeholder { color: var(--ui-muted); opacity: 1; }
  input[type="search"]::-webkit-search-cancel-button { cursor: pointer; }
  @media (pointer: coarse) { .box { background: var(--ui-control); box-shadow: none; padding-inline: 12px; } textarea, .ui-links:has(+ textarea) { padding-block: 10px; } }
  :host([disabled]) .box { opacity: 0.45; }`;

class Field extends LitElement {
  static properties = { value: {}, placeholder: {}, label: {}, name: { reflect: true }, required: { type: Boolean }, disabled: { type: Boolean, reflect: true } };
  static styles = [control, linkStyles, fieldStyles];
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };  // focus() on the element reaches the field

  constructor() {
    super();
    Object.assign(this, { value: "", placeholder: "", label: "" });
  }

  typed(event) {
    event.stopPropagation();  // the element itself says it, with its value already set
    this.value = event.target.value;
    told(this, event.type);
    follow(event.target);
  }

  check() {
    return this.renderRoot.querySelector("input, textarea").reportValidity();
  }
}

export class UiInput extends Field {
  static properties = { ...Field.properties, type: {}, autocomplete: {}, minlength: { type: Number }, step: {} };

  render() {
    return html`<label class="box"><slot name="lead"></slot><span class="ui-linked">${linkLayer(this.value)}<input type=${this.type || "text"} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled} ?required=${this.required}
      autocomplete=${this.autocomplete || "off"} minlength=${this.minlength || nothing} step=${this.step || nothing}
      @input=${this.typed} @change=${this.typed} @keydown=${(event) => { if (event.key === "Enter") told(this, "enter"); }} @scroll=${(event) => follow(event.target)} @keyup=${(event) => follow(event.target)}></span></label>`;
  }
}

export class UiText extends Field {
  static properties = { ...Field.properties, rows: { type: Number } };
  static styles = [control, linkStyles, fieldStyles, css`:host { display: flex; }`];  // several lines take the width they are given

  render() {
    return html`<label class="box" style="--rows: ${this.rows || 3}"><span class="ui-linked">${linkLayer(this.value)}<textarea rows=${this.rows || 3} aria-label=${this.label} placeholder=${this.placeholder} .value=${this.value} ?disabled=${this.disabled} ?required=${this.required}
      @input=${this.typed} @change=${this.typed} @scroll=${(event) => follow(event.target)}></textarea></span></label>`;
  }
}

if (!customElements.get("ui-input")) customElements.define("ui-input", UiInput);
if (!customElements.get("ui-text")) customElements.define("ui-text", UiText);
