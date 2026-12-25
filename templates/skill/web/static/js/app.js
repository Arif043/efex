// The app as a module: mount(target, host) draws it into one element and keeps to it. A page of its own
// (standalone.js) or a workspace that holds several apps calls mount. The widgets come from efex (ui/), the chat too (kit/).
import { watch } from "../kit/changes.js";
import "../kit/chat.js";
import { checked } from "../kit/session.js";
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { tokens } from "../ui/all.js";
import { language, t } from "./texts.js";

const STATE = { state: true };
const LOOK = { panel: "var(--ui-group)", sunk: "var(--ui-control)", ink: "var(--ui-ink)", muted: "var(--ui-muted)", line: "var(--ui-line)",
  accent: "var(--ui-accent)", fill: "var(--ui-fill)", fillInk: "var(--ui-on-accent)" };

class SkillApp extends LitElement {
  static properties = { host: { attribute: false }, entries: STATE, title: STATE, problem: STATE, chatting: STATE, path: STATE };
  static styles = [tokens, css`
    :host { display: block; height: 100%; color: var(--ui-ink); background: var(--ui-ground); font: var(--ui-size)/1.45 var(--ui-font); }
    .app { height: 100%; display: grid; grid-template-columns: minmax(0, 1fr); }
    .app.chatting { grid-template-columns: minmax(0, 1fr) minmax(300px, 400px); }
    main { overflow-y: auto; padding: 24px 16px calc(24px + var(--dock-room, 0px)); }
    .page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; max-width: 680px; margin-inline: auto; }
    header, form { display: flex; gap: 8px; align-items: center; }
    h1 { flex: 1; margin: 0; font-size: 2rem; letter-spacing: -0.02em; }
    form ui-input { flex: 1; }
    aside { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); min-height: 0; background: var(--ui-group); border-left: 0.5px solid var(--ui-line); padding-bottom: var(--dock-room, 0px); }
    .here { background: var(--ui-control); }
    @media (max-width: 720px) { .app.chatting { grid-template-columns: minmax(0, 1fr); } .app.chatting main { display: none; } }`];

  constructor() {
    super();
    Object.assign(this, { entries: null, title: "", problem: "", chatting: false, path: "" });
  }

  connectedCallback() {
    super.connectedCallback();
    this.path = this.host.path();
    this.host.onPath(() => { this.path = this.host.path(); });
    this.unwatch = (this.host.server?.watch ?? watch)(this.host.base, () => this.load());  // the workspace says when something changed
    this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.unwatch?.();
  }

  // Asks the skill, over the addresses app.json names. What went wrong is shown.
  async ask(path, body) {
    const url = `${this.host.base}api/${path}`;
    const init = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    const response = this.host.server ? await this.host.server.fetch(url, init) : checked(await fetch(url, init));
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error((data.error || response.statusText).replace(/^Error: /, ""));
    return data;
  }

  async load() {
    await this.ask("entries").then(({ entries }) => { this.entries = entries; }, (error) => { this.problem = error.message; });
  }

  async run(command, positional = [], options = {}) {
    this.problem = "";
    const done = await this.ask("run", { command, positional, options }).then(() => true, (error) => { this.problem = error.message; return false; });
    await this.load();
    return done;
  }

  async add(event) {
    event.preventDefault();
    if (this.title.trim() && await this.run("add", [], { title: this.title })) this.title = "";
  }

  // The switch goes back to what is kept: the entry moves to the other group, and the row it stood in shows the next one.
  async tick(event, entry) {
    event.currentTarget.checked = Boolean(entry.done);
    await this.run(entry.done ? "reopen" : "done", [String(entry.id)]);
  }

  row(entry) {
    const id = String(entry.id);
    return html`<ui-actions .items=${[["remove", t("Remove"), "bad"]]} label=${entry.title} @select=${() => this.run("remove", [id])}>
      <ui-row class=${this.path === `e/${id}` ? "here" : ""} label=${entry.title}>
        <ui-switch label=${`${t("Done")}: ${entry.title}`} .checked=${Boolean(entry.done)} @change=${(event) => this.tick(event, entry)}></ui-switch></ui-row></ui-actions>`;
  }

  group(heading, entries) {
    return entries.length ? html`<ui-group heading=${heading}>${entries.map((entry) => this.row(entry))}</ui-group>` : nothing;
  }

  render() {
    const entries = this.entries || [];
    return html`<div class="app ${this.chatting ? "chatting" : ""}" lang=${language}><main><div class="page">
      <header><h1>{{title}}</h1><ui-button aria-pressed=${String(this.chatting)} @click=${() => { this.chatting = !this.chatting; }}>${t("Assistant")}</ui-button></header>
      <form @submit=${this.add}><ui-input label=${t("What is to be kept?")} placeholder=${t("What is to be kept?")} .value=${this.title}
        @input=${(event) => { this.title = event.currentTarget.value; }} @keydown=${(event) => { if (event.key === "Enter") this.add(event); }}></ui-input>
        <ui-button kind="filled" ?disabled=${!this.title.trim()} @click=${this.add}>${t("Add")}</ui-button></form>
      ${this.problem ? html`<ui-note kind="bad">${this.problem}</ui-note>` : nothing}
      ${this.entries && !entries.length ? html`<ui-empty heading=${t("Nothing here yet.")} text=${t("Write the first entry above, or ask the assistant.")}></ui-empty>` : nothing}
      ${this.group(t("Open"), entries.filter((entry) => !entry.done))}${this.group(t("Done"), entries.filter((entry) => entry.done))}
    </div></main>${this.chatting ? html`<aside><agent-chat closable .base=${this.host.base} .server=${this.host.server} .tokens=${LOOK} .starters=${[t("What is open?")]}
      .welcome=${{ title: "{{title}}", text: t("What do you want to know or have done?") }} .placeholder=${t("Message")} @done=${() => this.load()} @close=${() => { this.chatting = false; }}></agent-chat></aside>` : nothing}</div>`;
  }
}

if (!customElements.get("{{name}}-app")) customElements.define("{{name}}-app", SkillApp);

// target: an element or a shadow root. host: where the app is served and its part of the address.
export function mount(target, host) {
  target.replaceChildren(Object.assign(document.createElement("{{name}}-app"), { host }));
}
