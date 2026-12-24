// A conversation, as Messages on an iPhone: what was said, one bubble after the other, and the field to answer in.
//
// <ui-messages label>: the bubbles, the oldest at the top. It scrolls itself and goes to its end when a message
// comes or goes; end() takes it there too, e.g. when another conversation opens. A screen reader hears it as a log.
//
// <ui-bubble out bad by meta>: one message. What the element holds is what was said; the slot "media" takes what
// came with it (a picture, a voice note), above the words. "out": it was sent from here, at the right in the colour
// of the app; otherwise it came in, at the left. "meta" a small line under it (the time, "sending"); "by" a word
// before it in bold, who wrote it ("Agent"). "bad": it went wrong (it was not sent), in red.
//
// <ui-composer value placeholder label send-label disabled>: the field to answer in, growing with what is
// written, and the button that sends. The slot "above" takes a line over the field (a draft to look at), "below"
// one under it. Fires "input" as it is written (with "value" set), "send" when the button or ⌘/Ctrl+Enter sends.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import "./button.js";
import { glyph, iconStyles } from "./icons.js";
import "./input.js";
import { t } from "./texts.js";
import { control, told } from "./tokens.js";

export class UiMessages extends LitElement {
  static properties = { label: {} };
  static styles = [control, css`
    :host { display: flex; flex-direction: column; gap: 8px; min-height: 0; padding: 18px 16px; overflow-y: auto; overscroll-behavior: contain;
      container: ui-messages / inline-size; }`];

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "log");
    this.count = -1;
  }

  updated(changed) {
    if (changed.has("label")) this.setAttribute("aria-label", this.label || "");
  }

  // To the newest message.
  end() {
    this.scrollTop = this.scrollHeight;
  }

  counted(event) {
    const count = event.target.assignedElements().length;
    if (count !== this.count) this.end();
    this.count = count;
  }

  render() {
    return html`<slot @slotchange=${this.counted}></slot>`;
  }
}

export class UiBubble extends LitElement {
  static properties = { out: { type: Boolean, reflect: true }, bad: { type: Boolean, reflect: true }, by: {}, meta: {}, said: { state: true } };
  static styles = [control, css`
    :host { display: block; align-self: flex-start; max-width: min(78%, 560px); }
    :host([out]) { align-self: flex-end; }
    @container ui-messages (max-width: 560px) { :host { max-width: 86%; } }
    .all { display: grid; gap: 2px; justify-items: start; }
    :host([out]) .all { justify-items: end; }
    p { margin: 0; padding: 8px 13px; border-radius: 18px; border-bottom-left-radius: 5px; background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line);
      white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    :host([out]) p { border-radius: 18px; border-bottom-right-radius: 5px; background: var(--ui-fill); color: var(--ui-on-accent); box-shadow: none; }
    :host([bad]) p { background: color-mix(in srgb, var(--ui-bad) 13%, transparent); color: var(--ui-ink); outline: 1px dashed var(--ui-bad); outline-offset: -1px; }
    p.none { display: none; }
    small { display: flex; gap: 6px; padding: 0 6px; font-size: var(--ui-small); color: var(--ui-muted); }
    small:empty { display: none; }
    :host([bad]) small { color: var(--ui-bad); }
    b { font-weight: 600; }
    ::slotted([slot="media"]) { max-width: 100%; }
    @media (prefers-reduced-motion: no-preference) {
      .all { animation: arrive 220ms cubic-bezier(0.16, 1, 0.3, 1); }
      @keyframes arrive { from { opacity: 0; translate: 0 6px; } }
    }`];

  constructor() {
    super();
    this.said = true;
  }

  // Whether the message has words, or only what came with it.
  heard(event) {
    this.said = event.target.assignedNodes({ flatten: true }).some((node) => node.textContent.trim());
  }

  render() {
    const line = [this.by ? html`<b>${this.by}</b>` : nothing, this.meta || nothing];
    return html`<div class="all"><slot name="media"></slot><p class=${this.said ? "" : "none"}><slot @slotchange=${this.heard}></slot></p>
      <small>${line}</small></div>`;
  }
}

export class UiComposer extends LitElement {
  static properties = { value: {}, placeholder: {}, label: {}, sendLabel: { attribute: "send-label" }, disabled: { type: Boolean, reflect: true } };
  static styles = [control, iconStyles, css`
    :host { display: grid; gap: 6px; padding: 10px 14px 14px; background: var(--ui-group); box-shadow: inset 0 0.5px 0 var(--ui-line); }
    .field { display: flex; align-items: flex-end; gap: 8px; }
    ui-text { flex: 1; min-width: 0; }`];

  constructor() {
    super();
    Object.assign(this, { value: "", placeholder: "", label: "", sendLabel: t("Send") });
  }

  typed(event) {
    event.stopPropagation();
    this.value = event.target.value;
    told(this, "input");
  }

  send() {
    if (!this.disabled && this.value.trim()) told(this, "send");
  }

  keyed(event) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      this.send();
    }
  }

  render() {
    return html`<slot name="above"></slot><div class="field"><ui-text rows="1" label=${this.label || this.placeholder} placeholder=${this.placeholder}
      .value=${this.value} @input=${this.typed} @change=${(event) => event.stopPropagation()} @keydown=${this.keyed}></ui-text>
      <ui-button icon kind="filled" label=${this.sendLabel} ?disabled=${this.disabled} @click=${this.send}>${glyph("up")}</ui-button></div><slot name="below"></slot>`;
  }
}

for (const [name, widget] of [["ui-messages", UiMessages], ["ui-bubble", UiBubble], ["ui-composer", UiComposer]]) if (!customElements.get(name)) customElements.define(name, widget);
