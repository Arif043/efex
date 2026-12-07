// Every widget of the design system on one page, to look at and to try: <base>ui/demo.html.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { ICONS, tokens } from "./all.js";

const WAYS = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
const PLACES = [["chat", "Chat"], ["calendar", "Today", "3", true], ["people", "People", "12"], ["chart", "Pipeline"], ["settings", "Settings"]];
const PEOPLE = [["Anna Meyer", "Meyer Bau"], ["Ben Brandt", "Brandt Elektro"], ["Clara Vogel", "Vogel & Söhne"]];
const DAYS = [["mo", "Mo"], ["tu", "Tu"], ["we", "We"], ["th", "Th"], ["fr", "Fr"]];

class UiDemo extends LitElement {
  static properties = { way: { state: true }, size: { state: true }, on: { state: true }, name: { state: true }, days: { state: true }, asking: { state: true }, place: { state: true }, beside: { state: true }, person: { state: true }, said: { state: true }, chosen: { state: true } };
  static styles = [tokens, css`
    :host { display: block; min-height: 100vh; padding: 32px 16px; background: var(--ui-ground); font: var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    main { max-width: 620px; margin: 0 auto; display: grid; gap: 24px; }
    h1 { margin: 0; font-size: 22px; }
    .frame { height: 420px; border-radius: var(--ui-box); overflow: hidden; box-shadow: 0 0 0 0.5px var(--ui-line); background: var(--ui-ground); }
    .frame main { display: block; padding: 18px; overflow: auto; }
    .frame aside { padding: 18px; }
    .tiles { padding: 14px; background: var(--ui-ground); }
    .icons { display: flex; flex-wrap: wrap; gap: 14px; padding: 12px var(--ui-pad); color: var(--ui-accent); }`];

  constructor() {
    super();
    Object.assign(this, { way: "auto", size: 40, on: true, name: "Workspace", days: ["mo", "tu"], asking: false, place: "people", beside: false, person: "", said: "", chosen: "" });
  }

  updated() {
    this.style.colorScheme = this.way === "auto" ? "light dark" : this.way;
  }

  sidebar() {
    return html`<ui-sidebar slot="sidebar" heading="App">${PLACES.map(([name, text, badge, alert]) => html`<ui-sidebar-item icon=${name} badge=${badge || ""} ?alert=${alert}
      ?current=${name === this.place} @click=${() => { this.place = name; }}>${text}</ui-sidebar-item>`)}
      <ui-button slot="foot" .pressed=${this.beside} @click=${() => { this.beside = !this.beside; }}>Aside</ui-button></ui-sidebar>`;
  }

  // The page of the place that is open: under a large title, People as a list with what is open beside it.
  page() {
    const [, title] = PLACES.find(([name]) => name === this.place);
    if (this.place !== "people") return html`<ui-page heading=${title} detail="The page of the place that is open."></ui-page>`;
    const person = PEOPLE.find(([name]) => name === this.person);
    return html`<ui-page heading=${title} detail=${`${PEOPLE.length}`}>
      <ui-input slot="search" type="search" label="Search" placeholder="Search"><ui-icon slot="lead" name="search"></ui-icon></ui-input>
      <ui-button slot="tools" icon kind="filled" label="New"><ui-icon name="plus"></ui-icon></ui-button>
      <ui-list-detail ?open=${Boolean(person)}><ui-group slot="list">${PEOPLE.map(([name, what]) => html`<ui-row press label=${name} detail=${what}
        ?current=${name === this.person} @click=${() => { this.person = name; }}></ui-row>`)}</ui-group>
        ${person ? html`<ui-page heading=${person[0]} detail=${person[1]} back="#" back-label="People" @back=${(event) => { event.preventDefault(); this.person = ""; }}>
          <ui-group><ui-row label="Last contact" detail="Today"></ui-row></ui-group></ui-page>` : html`<ui-empty heading="Nobody is open." text="Choose someone in the list."></ui-empty>`}
      </ui-list-detail></ui-page>`;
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
        <ui-row label="A menu" detail=${this.chosen ? `Chosen: ${this.chosen}` : "Commands behind a button"}>
          <ui-menu label="Sort" .items=${[["name", "By name"], ["day", "By day"]]} @select=${(event) => { this.chosen = event.target.value; }}>Sort</ui-menu>
          <ui-menu icon label="More" .items=${[["done", "Done"], ["later", "Later"], ["remove", "Remove", "bad"]]} @select=${(event) => { this.chosen = event.target.value; }}><ui-icon name="more"></ui-icon></ui-menu></ui-row>
        <ui-row label="A toast" detail="Says what just happened, and goes"><ui-button @click=${() => { this.said = "Saved"; }}>Save</ui-button></ui-row>
        <ui-row label="Badges"><ui-badge>3</ui-badge><ui-badge alert>1</ui-badge></ui-row>
      </ui-group>
      <ui-toast text=${this.said} @close=${() => { this.said = ""; }}></ui-toast>
      <ui-group heading="Overview" foot="Each part says what is in it; a press opens it. Two by two where it is narrow.">
        <div class="tiles"><ui-tiles label="Parts">
          <ui-tile icon="notebook" heading="Journal" badge="12" href="#journal"><span>Called about the offer · yesterday</span><span>Met at the fair · last week</span></ui-tile>
          <ui-tile icon="alarm" heading="Follow-ups" badge="1" alert href="#followups"><span>Send the contract · 2 days late</span></ui-tile>
          <ui-tile icon="handshake" heading="Deals" empty="Nothing yet" href="#deals"></ui-tile>
          <ui-tile icon="file" heading="Documents" badge="3" href="#documents"><span>Offer.pdf</span><span>Contract.pdf</span></ui-tile>
        </ui-tiles></div>
      </ui-group>
      <ui-group heading="Rows that lead on">
        <ui-row label="Leads somewhere" detail="A row with an address" href="#there"></ui-row>
        <ui-row label="Is pressed" detail="Opens a sheet" press @click=${() => { this.asking = true; }}></ui-row>
        <ui-fold label="Opens" detail="What belongs to it lies inside"><ui-row label="Days"><ui-toggles label="Days" .options=${DAYS} .values=${this.days}
          @change=${(event) => { this.days = event.target.values; }}></ui-toggles></ui-row></ui-fold>
      </ui-group>
      <ui-group heading="Frame" foot="Sidebar, page and aside. On a narrow window the sidebar is the tab bar and the aside covers the page.">
        <div class="frame"><ui-split ?aside-open=${this.beside}>${this.sidebar()}
          <main>${this.page()}</main>
          <aside slot="aside">What stands beside the page.</aside></ui-split></div></ui-group>
      <ui-group heading="Icons"><div class="icons">${Object.keys(ICONS).map((name) => html`<ui-icon name=${name} title=${name}></ui-icon>`)}</div></ui-group>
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
