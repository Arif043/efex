// Every widget of the design system on one page, to look at and to try: <base>ui/demo.html.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { tokens } from "./all.js";
const WAYS = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
// The widget an event came from, with the value it holds.
const from = (event) => event.target;
class UiDemo extends LitElement {
    static properties = { way: { state: true }, size: { state: true }, on: { state: true }, name: { state: true } };
    static styles = [tokens, css `
    :host { display: block; min-height: 100vh; padding: 32px 16px; background: var(--ui-ground); font: var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    main { max-width: 620px; margin: 0 auto; display: grid; gap: 24px; }
    h1 { margin: 0; font-size: 22px; }`];
    constructor() {
        super();
        Object.assign(this, { way: "auto", size: 40, on: true, name: "Workspace" });
    }
    updated() {
        this.style.colorScheme = this.way === "auto" ? "light dark" : this.way;
    }
    render() {
        return html `<main><h1>Design system</h1>
      <ui-group heading="Choices" foot="A pop-up button for many choices, segments for a few.">
        <ui-row label="Appearance"><ui-select label="Appearance" .options=${WAYS} .value=${this.way} @change=${(event) => { this.way = from(event).value; }}></ui-select></ui-row>
        <ui-row label="The same, in sight"><ui-segmented label="Appearance" .options=${WAYS} .value=${this.way} @change=${(event) => { this.way = from(event).value; }}></ui-segmented></ui-row>
        <ui-row label="Notifications" detail="On or off, at once"><ui-switch label="Notifications" ?checked=${this.on} @change=${(event) => { this.on = from(event).checked; }}></ui-switch></ui-row>
      </ui-group>
      <ui-group heading="Values">
        <ui-row label="Size" detail=${`${this.size} %`}><ui-slider label="Size" style="width: 220px" .value=${this.size} @input=${(event) => { this.size = from(event).value; }}></ui-slider></ui-row>
        <ui-row label="Name"><ui-input label="Name" style="width: 220px" .value=${this.name} @input=${(event) => { this.name = from(event).value; }}></ui-input></ui-row>
      </ui-group>
      <ui-group heading="Buttons">
        <ui-row label="What a button is for"><ui-button>Choose</ui-button><ui-button kind="filled">Save</ui-button><ui-button kind="quiet">Reset</ui-button><ui-button kind="bad">Remove</ui-button></ui-row>
        <ui-row label="Not now"><ui-button disabled>Choose</ui-button><ui-button kind="filled" disabled>Save</ui-button></ui-row>
      </ui-group></main>`;
    }
}
customElements.define("ui-demo", UiDemo);
