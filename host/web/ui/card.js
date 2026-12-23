// <ui-card heading detail meta>: one thing that stands on its own: a title, a small line under it, a small word
// beside it (a time), what it says, and in the slot "actions" what can be done about it. Without a title it is the
// box alone. --ui-gap: the room between its parts (10px).
// <ui-note kind="ok|bad">: a line that tells what happened or what went wrong.
// <ui-empty heading text>: what a place says while nothing is in it.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

export class UiCard extends LitElement {
  static properties = { heading: {}, detail: {}, meta: {}, acts: { state: true } };
  static styles = [control, css`
    :host { display: grid; gap: var(--ui-gap, 10px); min-width: 0; padding: var(--ui-pad); border-radius: var(--ui-box); background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line); }
    header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    header div { display: grid; gap: 2px; min-width: 0; }
    b { font-weight: 600; overflow-wrap: anywhere; }
    header span { font-size: var(--ui-small); color: var(--ui-muted); }
    small { font-size: var(--ui-small); color: var(--ui-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .acts { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
    .acts[hidden] { display: none; }`];

  render() {
    const head = this.heading || this.meta ? html`<header><div><b>${this.heading}</b>${this.detail ? html`<span>${this.detail}</span>` : nothing}</div>${this.meta ? html`<small>${this.meta}</small>` : nothing}</header>` : nothing;
    return html`${head}<slot></slot><div class="acts" ?hidden=${!this.acts}><slot name="actions" @slotchange=${(event) => { this.acts = event.target.assignedElements().length > 0; }}></slot></div>`;
  }
}

export class UiNote extends LitElement {
  static properties = { kind: { reflect: true } };
  static styles = [control, css`
    :host { display: block; padding: 8px var(--ui-pad); border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-accent) 14%, transparent); color: var(--ui-accent); }
    :host([kind="bad"]) { background: color-mix(in srgb, var(--ui-bad) 13%, transparent); color: var(--ui-bad); }`];

  render() {
    return html`<slot></slot>`;
  }
}

export class UiEmpty extends LitElement {
  static properties = { heading: {}, text: {} };
  static styles = [control, css`
    :host { display: grid; gap: 6px; justify-items: center; text-align: center; padding: 56px 24px; color: var(--ui-muted); }
    b { color: var(--ui-ink); font-size: calc(var(--ui-size) * 1.2); font-weight: 600; }
    p { margin: 0; max-width: 46ch; }`];

  render() {
    return html`<b>${this.heading}</b>${this.text ? html`<p>${this.text}</p>` : nothing}<slot></slot>`;
  }
}

for (const [name, widget] of [["ui-card", UiCard], ["ui-note", UiNote], ["ui-empty", UiEmpty]]) if (!customElements.get(name)) customElements.define(name, widget);
