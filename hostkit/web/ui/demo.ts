// Every widget of the design system on one page, to look at and to try: <base>ui/demo.html.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { type Choice, tokens } from "./all.js";
import type { UiInput } from "./input.js";
import type { UiSelect } from "./select.js";
import type { UiSlider } from "./slider.js";
import type { UiSwitch } from "./switch.js";

const WAYS: readonly Choice[] = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
// The widget an event came from, with the value it holds.
const from = <Widget extends HTMLElement>(event: Event): Widget => event.target as Widget;

class UiDemo extends LitElement {
  static override properties = { way: { state: true }, size: { state: true }, on: { state: true }, name: { state: true } };
  declare way: string;
  declare size: number;
  declare on: boolean;
  declare name: string;
  static override styles = [tokens, css`
    :host { display: block; min-height: 100vh; padding: 32px 16px; background: var(--ui-ground); font: var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    main { max-width: 620px; margin: 0 auto; display: grid; gap: 24px; }
    h1 { margin: 0; font-size: 22px; }`];

  constructor() {
    super();
    Object.assign(this, { way: "auto", size: 40, on: true, name: "Workspace" });
  }

  protected override updated(): void {
    this.style.colorScheme = this.way === "auto" ? "light dark" : this.way;
  }

  protected override render() {
    return html`<main><h1>Design system</h1>
      <ui-group heading="Choices" foot="A pop-up button for many choices, segments for a few.">
        <ui-row label="Appearance"><ui-select label="Appearance" .options=${WAYS} .value=${this.way} @change=${(event: Event) => { this.way = from<UiSelect>(event).value; }}></ui-select></ui-row>
        <ui-row label="The same, in sight"><ui-segmented label="Appearance" .options=${WAYS} .value=${this.way} @change=${(event: Event) => { this.way = from<UiSelect>(event).value; }}></ui-segmented></ui-row>
        <ui-row label="Notifications" detail="On or off, at once"><ui-switch label="Notifications" ?checked=${this.on} @change=${(event: Event) => { this.on = from<UiSwitch>(event).checked; }}></ui-switch></ui-row>
      </ui-group>
      <ui-group heading="Values">
        <ui-row label="Size" detail=${`${this.size} %`}><ui-slider label="Size" style="width: 220px" .value=${this.size} @input=${(event: Event) => { this.size = from<UiSlider>(event).value; }}></ui-slider></ui-row>
        <ui-row label="Name"><ui-input label="Name" style="width: 220px" .value=${this.name} @input=${(event: Event) => { this.name = from<UiInput>(event).value; }}></ui-input></ui-row>
      </ui-group>
      <ui-group heading="Buttons">
        <ui-row label="What a button is for"><ui-button>Choose</ui-button><ui-button kind="filled">Save</ui-button><ui-button kind="quiet">Reset</ui-button><ui-button kind="bad">Remove</ui-button></ui-row>
        <ui-row label="Not now"><ui-button disabled>Choose</ui-button><ui-button kind="filled" disabled>Save</ui-button></ui-row>
      </ui-group></main>`;
  }
}

customElements.define("ui-demo", UiDemo);
