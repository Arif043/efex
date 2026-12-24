// Taking an app into the workspace from a page, or a new version of one: a ZIP file or the address of a Git
// repository. First the skill is looked at and nothing changes: who it is and what it may do beside its pages
// (commands, addresses anybody outside may call, servers it talks to, a command that keeps running, keys it
// needs). Then it is added, or, if the skill is here already, its new version replaces the old one and its apps
// keep their data. Only an administrator is offered this (Settings, Apps): an app brings code that runs on this
// computer. It is the element <efex-install>, a sheet that start() opens.
import { html, nothing } from "../kit/vendor/lit.js";
import { browser } from "../kit/server.js";
import { Page, say } from "./page.js";
import { menuStyles } from "./styles-menu.js";
import { pageStyles } from "./styles-page.js";
import { t } from "./texts.js";

// A route of the workspace: a file as the body, or JSON.
async function sent(server, base, path, file, body) {
  const asked = file ? { method: "POST", body: file, headers: { "x-name": encodeURIComponent(file.name) } }
    : { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } };
  const answer = await server.fetch(`${base}api/skills/${path}${file ? "" : "-git"}`, asked);
  const said = await answer.json();
  if (!answer.ok) throw new Error(String(said.error || answer.statusText).replace(/^Error: /, ""));
  return said;
}

// What the skill may do beyond showing its pages, one line each; nothing for what it does not bring.
export function brought(seen) {
  const lines = [
    [seen.commands.length, "Commands its pages may run", seen.commands.join(", ")],
    [seen.webhooks.length, "Addresses anybody outside may call", seen.webhooks.join(", ")],
    [seen.connect.length, "Servers its pages talk to", seen.connect.join(", ")],
    [seen.workers.length, "Keeps running beside the workspace", seen.workers.join(", ")],
    [seen.secrets.length, "Keys it needs from the vault", seen.secrets.join(", ")],
    [seen.delegates, "Its agent may hand work to other apps", ""],
    [seen.tools.length, "Tools its agent may use without asking", seen.tools.join(", ")],
  ].filter(([shown]) => shown);
  if (!lines.length) return html`<ui-group><ui-row label=${t("It only shows its pages and runs its own command line.")}></ui-row></ui-group>`;
  return html`<ui-group heading=${t("What it may do")} foot=${t("An app runs on this computer with the rights of the workspace. Take only apps whose author you trust.")}>
    ${lines.map(([, label, detail]) => html`<ui-row wide label=${t(label)} detail=${detail}></ui-row>`)}</ui-group>`;
}

export class EfexInstall extends Page {
  // target: the app whose new version is taken, or null for a new app.
  static properties = { ...Page.properties, base: {}, open: { state: true }, target: { state: true }, way: { state: true }, file: { state: true }, address: { state: true }, seen: { state: true }, busy: { state: true } };
  static styles = [pageStyles, menuStyles];

  constructor() {
    super();
    Object.assign(this, { server: browser, open: false, target: null, way: "zip", file: null, address: "", seen: null, busy: false });
  }

  // Opens the sheet: for a new app, or with an app of the workspace ({title, skill}) for its new version.
  start(target = null) {
    Object.assign(this, { open: true, target, way: "zip", file: null, address: "", seen: null, busy: false, problem: "" });
  }

  reset() {
    Object.assign(this, { open: false, target: null, way: "zip", file: null, address: "", seen: null, busy: false, problem: "" });
  }

  get source() {
    return this.way === "zip" ? this.file : null;
  }

  async step(path) {
    this.problem = "";
    this.busy = true;
    try {
      return await sent(this.server, this.base, path, this.source, { address: this.address.trim() });
    } catch (error) {
      this.problem = error.message;
      return null;
    } finally {
      this.busy = false;
    }
  }

  async look() {
    if (this.way === "zip" ? !this.file : !this.address.trim()) return;
    const seen = await this.step("look");
    const wanted = this.target?.skill.split("/").pop();
    if (seen && wanted && seen.name !== wanted) {  // another skill than the app's: nothing to update with
      this.problem = t("This is “{found}”, not a new version of “{app}”.").replace("{found}", seen.title).replace("{app}", this.target.title);
      return;
    }
    this.seen = seen;
  }

  async take() {
    const done = await this.step(this.seen.here ? "update" : "add");
    if (!done) return;
    say(this, "installed", done);
    this.reset();
  }

  choose() {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: ".zip,application/zip" });
    input.addEventListener("change", () => { Object.assign(this, { file: input.files[0] || null, seen: null }); });
    input.click();
  }

  get asking() {
    const ways = [["zip", t("ZIP file")], ["git", t("Git repository")]];
    const where = this.way === "zip"
      ? html`<ui-row label=${this.file ? this.file.name : t("No file chosen")}><ui-button @click=${() => this.choose()}>${t("Choose file")}</ui-button></ui-row>`
      : html`<ui-row wide label=${t("Address")}><ui-input class="long" label=${t("Address")} placeholder="https://github.com/…/….git" .value=${this.address}
          @input=${(event) => { this.address = event.currentTarget.value; this.seen = null; }}></ui-input></ui-row>`;
    return html`<ui-segmented label=${t("From")} .options=${ways} .value=${this.way} @change=${(event) => { Object.assign(this, { way: event.currentTarget.value, seen: null }); }}></ui-segmented>
      <ui-group foot=${t("The app is copied into the workspace. Nothing is added before you have seen what it brings.")}>${where}</ui-group>`;
  }

  get shown() {
    const { seen } = this;
    const said = this.target ? "Its new version replaces the old one; the data of its apps stays." : "This app is here already. Its new version replaces the old one; its data stays.";
    const here = seen.here ? html`<ui-note>${t(said)}${seen.apps.length ? ` (${seen.apps.join(", ")})` : ""}</ui-note>` : nothing;
    return html`<ui-group heading=${seen.title}>${seen.description ? html`<ui-row wide label=${seen.description}></ui-row>` : nothing}</ui-group>${here}${brought(seen)}`;
  }

  get sheet() {
    const ready = this.way === "zip" ? Boolean(this.file) : Boolean(this.address.trim());
    const act = this.seen
      ? html`<ui-button slot="end" kind="filled" ?disabled=${this.busy} @click=${() => this.take()}>${t(this.seen.here ? "Update" : "Add")}</ui-button>`
      : html`<ui-button slot="end" kind="filled" ?disabled=${!ready || this.busy} @click=${() => this.look()}>${t(this.busy ? "Looking …" : "Look at it")}</ui-button>`;
    const heading = this.target ? `${t("Update")}: ${this.target.title}` : t("Add app");
    return html`<ui-sheet open heading=${heading} @close=${() => this.reset()}>${this.note}${this.asking}${this.seen ? this.shown : nothing}
      <ui-button slot="start" @click=${() => this.reset()}>${t("Cancel")}</ui-button>${act}</ui-sheet>`;
  }

  render() {
    return this.open ? this.sheet : nothing;
  }
}

if (!customElements.get("efex-install")) customElements.define("efex-install", EfexInstall);
