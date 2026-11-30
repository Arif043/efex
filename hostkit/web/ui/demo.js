// Every widget of the design system on one page, to look at and to try: <base>ui/demo.html.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { tokens } from "./all.js";

const WAYS = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
const DAYS = [["mo", "Mo"], ["tu", "Tu"], ["we", "We"], ["th", "Th"], ["fr", "Fr"]];

class UiDemo extends LitElement {
  static properties = { way: { state: true }, size: { state: true }, on: { state: true }, name: { state: true }, days: { state: true }, asking: { state: true } };
  static styles = [tokens, css`
    :host { display: block; min-height: 100vh; padding: 32px 16px; background: var(--ui-ground); font: var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    main { max-width: 620px; margin: 0 auto; display: grid; gap: 24px; }
    h1 { margin: 0; font-size: 22px; }`];

  constructor() {
    super();
    Object.assign(this, { way: "auto", size: 40, on: true, name: "Workspace", days: ["mo", "tu"], asking: false });
  }

  updated() {
    this.style.colorScheme = this.way === "auto" ? "light dark" : this.way;
  }

  render() {
    return html`<main><h1>Design system</h1>
      <ui-group heading="Choices" foot="A pop-up button for many choices, segments for a few.">
        <ui-row label="Appearance"><ui-select label="Appearance" .options=${WAYS} .value=${this.way} @change=${(event) => { this.way = event.target.value; }}></ui-select></ui-row>
        <ui-row label="The same, in sight"><ui-segmented label="Appearance" .options=${WAYS} .value=${this.way} @change=${(event) => { this.way = event.target.value; }}></ui-segmented></ui-row>
        <ui-row label="Notifications" detail="On or off, at once"><ui-switch label="Notifications" ?checked=${this.on} @change=${(event) => { this.on = event.target.checked; }}></ui-switch></ui-row>
      </ui-group>
      <ui-group heading="Values">
        <ui-row label="Size" detail=${`${this.size} %`}><ui-slider label="Size" style="width: 220px" .value=${this.size} @input=${(event) => { this.size = event.target.value; }}></ui-slider></ui-row>
        <ui-row label="Name"><ui-input label="Name" style="width: 220px" .value=${this.name} @input=${(event) => { this.name = event.target.value; }}></ui-input></ui-row>
      </ui-group>
      <ui-group heading="Buttons">
        <ui-row label="What a button is for"><ui-button>Choose</ui-button><ui-button kind="filled">Save</ui-button><ui-button kind="quiet">Reset</ui-button><ui-button kind="bad">Remove</ui-button></ui-row>
        <ui-row label="Not now"><ui-button disabled>Choose</ui-button><ui-button kind="filled" disabled>Save</ui-button></ui-row>
      </ui-group>
      <ui-group heading="Rows that lead on">
        <ui-row label="Leads somewhere" detail="A row with an address" href="#there"></ui-row>
        <ui-row label="Is pressed" detail="Opens a sheet" press @click=${() => { this.asking = true; }}></ui-row>
        <ui-fold label="Opens" detail="What belongs to it lies inside"><ui-row label="Days"><ui-toggles label="Days" .options=${DAYS} .values=${this.days}
          @change=${(event) => { this.days = event.target.values; }}></ui-toggles></ui-row></ui-fold>
      </ui-group>
      <ui-card heading="A card" meta="10:42">What stands on its own, with what can be done about it.<ui-button slot="actions">No</ui-button><ui-button slot="actions" kind="filled">Allow</ui-button></ui-card>
      <ui-note>Kept.</ui-note><ui-note kind="bad">That did not work.</ui-note>
      <ui-empty heading="Nothing waits." text="What a place says while nothing is in it."></ui-empty>
      <ui-sheet heading="A sheet" ?open=${this.asking} @close=${() => { this.asking = false; }}>
        <ui-group><ui-row wide><ui-text label="Text" placeholder="Several lines" style="display: flex"></ui-text></ui-row></ui-group>
        <ui-button slot="start" @click=${() => { this.asking = false; }}>Cancel</ui-button><ui-button slot="end" kind="filled" @click=${() => { this.asking = false; }}>Add</ui-button>
      </ui-sheet></main>`;
  }
}

customElements.define("ui-demo", UiDemo);
