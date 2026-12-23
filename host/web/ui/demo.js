// Every widget of the design system on one page, to look at and to try: <base>ui/demo.html.
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { ICONS, sure, tokens } from "./all.js";
import { install } from "./spotlight.js";

const WAYS = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
const PLACES = [["chat", "Chat"], ["calendar", "Today", "3", true], ["people", "People", "12"], ["chart", "Pipeline"], ["settings", "Settings"]];
const PEOPLE = [["Anna Meyer", "Meyer Bau"], ["Ben Brandt", "Brandt Elektro"], ["Clara Vogel", "Vogel & Söhne"]];
const DAYS = [["mo", "Mo"], ["tu", "Tu"], ["we", "We"], ["th", "Th"], ["fr", "Fr"]];

class UiDemo extends LitElement {
  static properties = { column: { state: true }, way: { state: true }, size: { state: true }, on: { state: true }, name: { state: true }, days: { state: true }, asking: { state: true }, place: { state: true }, beside: { state: true }, person: { state: true }, said: { state: true }, chosen: { state: true }, count: { state: true }, share: { state: true }, talk: { state: true }, typed: { state: true }, dropped: { state: true }, time: { state: true }, note: { state: true }, day: { state: true }, moment: { state: true }, wrong: { state: true } };
  static styles = [tokens, css`
    :host { display: block; min-height: 100vh; padding: 32px 16px; background: var(--ui-ground); font: var(--ui-size)/1.3 var(--ui-font); color: var(--ui-ink); }
    main { max-width: 620px; margin: 0 auto; display: grid; gap: 24px; }
    h1 { margin: 0; font-size: 22px; }
    .frame { height: 420px; border-radius: var(--ui-box); overflow: hidden; box-shadow: 0 0 0 0.5px var(--ui-line); background: var(--ui-ground); }
    .frame main { display: block; padding: 18px; overflow: auto; }
    .frame aside { padding: 18px; }
    .tiles { padding: 14px; background: var(--ui-ground); }
    .talk { display: flex; flex-direction: column; height: 320px; background: var(--ui-ground); }
    .talk ui-messages { flex: 1; }
    ui-drop { display: grid; place-items: center; min-height: 110px; padding: 16px; color: var(--ui-muted); text-align: center; }
    .under { position: relative; height: 130px; padding: 14px var(--ui-pad); color: var(--ui-muted); }
    .icons { display: flex; flex-wrap: wrap; gap: 14px; padding: 12px var(--ui-pad); color: var(--ui-accent); }`];

  constructor() {
    super();
    Object.assign(this, { way: "auto", size: 40, on: true, name: "Workspace", days: ["mo", "tu"], asking: false, place: "people", beside: false, person: "", said: "", chosen: "", count: 5, share: 0.4, column: "",
      talk: [["in", "Hello, are you open on Saturday?"], ["out", "Yes, from 9 to 14.", "Agent"]], typed: "", dropped: "", day: "2026-12-08", moment: "2026-12-08T14:30", wrong: "", time: "09:30", note: "Called about the offer, see [[Meyer Bau]]." });
    install();  // ⌘K, Ctrl+K or / opens it, as on every page of the host
  }

  updated() {
    this.style.colorScheme = this.way === "auto" ? "light dark" : this.way;
  }

  async ask() {
    const yes = await sure(this, "Remove Anna Meyer?", { detail: "Her record and journal go too.", yes: "Remove", no: "Cancel", bad: true });
    this.said = yes ? "Removed" : "Kept";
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
        <ui-row label="A day" detail=${this.day || "None"}><ui-date label="Day" optional .value=${this.day} @change=${(event) => { this.day = event.target.value; }}></ui-date></ui-row>
        <ui-row label="A day and its time" detail=${this.moment || "None"}><ui-date label="When" time optional .value=${this.moment} @change=${(event) => { this.moment = event.target.value; }}></ui-date></ui-row>
        <ui-row label="A time" detail=${this.time || "None"}><ui-time label="Time" optional .value=${this.time} @change=${(event) => { this.time = event.target.value; }}></ui-time></ui-row>
        <ui-row label="Notifications" detail="On or off, at once"><ui-switch label="Notifications" ?checked=${this.on} @change=${(event) => { this.on = event.target.checked; }}></ui-switch></ui-row>
      </ui-group>
      <ui-group heading="Values">
        <ui-row label="Size" detail=${`${this.size} %`}><ui-slider label="Size" style="width: 220px" .value=${this.size} @input=${(event) => { this.size = event.target.value; }}></ui-slider></ui-row>
        <ui-row wide label="Several lines"><ui-text label="Note" rows="2" style="display: flex" .value=${this.note} @input=${(event) => { this.note = event.target.value; }}></ui-text></ui-row>
        <ui-row label="Name"><ui-input label="Name" style="width: 220px" .value=${this.name} @input=${(event) => { this.name = event.target.value; }}></ui-input></ui-row>
      </ui-group>
      <ui-group heading="Buttons">
        <ui-row label="What a button is for"><ui-button>Choose</ui-button><ui-button kind="filled">Save</ui-button><ui-button kind="quiet">Reset</ui-button><ui-button kind="bad">Remove</ui-button></ui-row>
        <ui-row label="Not now"><ui-button disabled>Choose</ui-button><ui-button kind="filled" disabled>Save</ui-button></ui-row>
        <ui-row label="A menu" detail=${this.chosen ? `Chosen: ${this.chosen}` : "Commands behind a button"}>
          <ui-menu label="Sort" .items=${[["name", "By name"], ["day", "By day"]]} @select=${(event) => { this.chosen = event.target.value; }}>Sort</ui-menu>
          <ui-menu icon label="More" .items=${[["done", "Done"], ["later", "Later"], ["remove", "Remove", "bad"]]} @select=${(event) => { this.chosen = event.target.value; }}><ui-icon name="more"></ui-icon></ui-menu></ui-row>
        <ui-row label="A toast" detail="Says what just happened, and goes"><ui-button @click=${() => { this.said = "Saved"; }}>Save</ui-button></ui-row>
        <ui-row label="Ask first" detail="Before what cannot be taken back"><ui-button kind="bad" @click=${() => this.ask()}>Remove</ui-button></ui-row>
        <ui-row label="Spotlight" detail="⌘K, Ctrl+K or /: notes and apps"><ui-button @click=${() => document.querySelector("ui-spotlight")?.show()}>Search</ui-button></ui-row>
        <ui-row label="Tags"><ui-tag>Plain</ui-tag><ui-tag kind="accent">Accent</ui-tag><ui-tag kind="warn">Warn</ui-tag><ui-tag kind="bad">Bad</ui-tag></ui-row>
        <ui-row label="Badges"><ui-badge>3</ui-badge><ui-badge alert>1</ui-badge></ui-row>
      </ui-group>
      <ui-group heading="At work and steps">
        <ui-row label="A stepper" detail="− and +, held down it goes on"><ui-stepper label="Minutes" min="0" max="20" .value=${this.count} @change=${(event) => { this.count = event.target.value; }}></ui-stepper></ui-row>
        <ui-row label="At work"><ui-tag kind="accent" style="display: inline-flex; align-items: center; gap: 4px"><ui-activity></ui-activity>The agent works</ui-tag><ui-activity label="Loading"></ui-activity></ui-row>
        <ui-row label="How far" detail=${`${Math.round(this.share * 100)} %`}><ui-progress style="width: 160px" label="Sent" .value=${this.share}></ui-progress>
          <ui-progress ring label="Sent" .value=${this.share}></ui-progress><ui-button @click=${() => { this.share = this.share >= 1 ? 0 : Math.min(1, this.share + 0.2); }}>On</ui-button></ui-row>
        <ui-row wide label="Still coming"><ui-placeholder rows="2" avatar label="Loading"></ui-placeholder></ui-row>
        <ui-row label="A picture coming"><ui-placeholder box style="--ui-placeholder-width: 120px"></ui-placeholder></ui-row>
        <ui-row label="Running on"><ui-progress style="width: 160px" label="Loading"></ui-progress></ui-row>
        <ui-row label="Whom it is with"><ui-avatar name="Anna Meyer"></ui-avatar><ui-avatar name="ben"></ui-avatar><ui-avatar name="Clara Vogel" style="--ui-avatar: 28px"></ui-avatar></ui-row>
      </ui-group>
      <ui-group heading="Commands of a row" foot="A right click, a long press, or wipe a row to the left with a finger.">
        ${PEOPLE.map(([name, what]) => html`<ui-actions label=${name} .items=${[["call", "Call"], ["later", "Later"], ["remove", "Remove", "bad"]]}
          @select=${(event) => { this.said = `${event.target.value}: ${name}`; }}><ui-row press label=${name} detail=${what}><ui-avatar slot="lead" name=${name} style="--ui-avatar: 30px"></ui-avatar></ui-row></ui-actions>`)}
      </ui-group>
      <ui-group heading="A conversation"><div class="talk">
        <ui-messages label="Anna Meyer">${this.talk.map(([way, text, by]) => html`<ui-bubble ?out=${way === "out"} by=${by || ""} meta="10:42">${text}</ui-bubble>`)}
          <ui-bubble out bad meta="Not sent">See you then.</ui-bubble></ui-messages>
        <ui-composer label="Message" placeholder="Message" .value=${this.typed} @input=${(event) => { this.typed = event.target.value; }}
          @send=${() => { this.talk = [...this.talk, ["out", this.typed]]; this.typed = ""; }}></ui-composer></div></ui-group>
      <ui-group heading="What went wrong" foot="Stays at the foot of the app until the next try worked or it is closed.">
        <div class="under">The page under it can still be used.
          <ui-button @click=${() => { this.wrong = this.wrong ? "" : "The library could not be read: the folder is gone."; }}>${this.wrong ? "It worked" : "Fail"}</ui-button>
          <ui-banner text=${this.wrong} close-label="Close" @close=${() => { this.wrong = ""; }}><ui-button kind="quiet" @click=${() => { this.wrong = ""; }}>Try again</ui-button></ui-banner></div></ui-group>
      <ui-group heading="A table" foot="A press on a name sorts by it, a second press the other way.">
        <ui-table sortable label="Offers" .columns=${[{ label: "Offer" }, { label: "Provider" }, { label: "Price per kWp", num: true }, { label: "Warranty", num: true }]}
          .rows=${[["Solar basic", "Meyer Bau", { show: "1.290 €", by: 1290 }, { show: "10 years", by: 10 }], ["Roof plus", "Brandt Elektro", { show: "1.140 €", by: 1140 }, { show: "25 years", by: 25 }],
            ["Sun 12", "Vogel & Söhne", { show: "1.420 €", by: 1420 }, { show: "15 years", by: 15 }]]}></ui-table></ui-group>
      <ui-card heading="Drawings" detail="A ring, columns of what things are made of, the days something happened, and a bar.">
        <div style="display: flex; align-items: center; gap: 16px"><ui-ring value="3" total="4" label="3 of 4 saved"></ui-ring><ui-ring kind="warn" value="1" total="4" style="--ui-ring: 64px"></ui-ring>
          <div style="flex: 1; display: grid; gap: 8px"><ui-meter value="0.8" series="1"></ui-meter><ui-meter value="0.35" series="2"></ui-meter><ui-meter value="0.1"></ui-meter></div></div>
        <ui-columns label="Sales" .series=${[{ name: "shop", title: "Shop" }, { name: "fair", title: "Fair" }, { name: "rest", title: "Others", rest: true }]} .value=${this.column}
          .columns=${[["Mon", 12, 4, 1], ["Tue", 18, 0, 2], ["Wed", 9, 7, 0], ["Thu", 22, 5, 3], ["Fri", 15, 9, 1]].map(([label, shop, fair, rest]) => ({ id: label, label, title: label, values: { shop, fair, rest } }))}
          @change=${(event) => { this.column = event.target.value; }}></ui-columns>
        <ui-days style="max-width: 240px" weeks="10" none="None" more="3 or more a day" empty="nothing" label="The days of the last 10 weeks"
          .dates=${[0, 0, 1, 3, 3, 3, 8, 9, 15, 22, 23, 40].map((ago) => new Date(Date.now() - ago * 86_400_000))}></ui-days></ui-card>
      <ui-group heading="Dropped files"><ui-drop label="Drop to add" @files=${(event) => { this.dropped = event.target.files.map((file) => file.name).join(", "); }}>
        ${this.dropped || "Drag files from the desktop here."}</ui-drop></ui-group>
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
      <ui-card heading="Long words" detail="Cut after their first lines until they are asked for."><ui-more lines="3" more="Show more" less="Show less">
        <p style="margin: 0; white-space: pre-wrap">${"You are the assistant of the café and write the plan of the week every Monday. Read the shifts, check that each one is taken, and name who stands in where somebody is missing. ".repeat(5)}</p></ui-more></ui-card>
      <ui-note>Kept.</ui-note><ui-note kind="bad">That did not work.</ui-note>
      <ui-empty heading="Nothing waits." text="What a place says while nothing is in it."></ui-empty>
      <ui-sheet heading="A sheet" ?open=${this.asking} @close=${() => { this.asking = false; }}>
        <ui-group><ui-row wide><ui-text label="Text" placeholder="Several lines" style="display: flex"></ui-text></ui-row></ui-group>
        <ui-button slot="start" @click=${() => { this.asking = false; }}>Cancel</ui-button><ui-button slot="end" kind="filled" @click=${() => { this.asking = false; }}>Add</ui-button>
      </ui-sheet></main>`;
  }
}

customElements.define("ui-demo", UiDemo);
