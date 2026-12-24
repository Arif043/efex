// A widget on the home screen, as on macOS: a small view of an app beside the tiles. The app says what is in it
// (its command prints JSON, host/widgets.py), the workspace draws it after one of two templates, so no code of
// the app runs here:
//
//   number  a large value with what it counts, and a line under it
//   list    a few lines with a detail each; a tap on a line opens that place in the app
//
// It looks again whenever its app says it has something new, never in a rhythm. A tap on the widget opens the
// app, at the place the widget names. It is the element <efex-widget>; `spec` says which widget it shows:
// { key, title, template, size, url (where the app is served), app (for its picture) }, and `go` opens a place
// of the app. `server` is whom it asks (kit/server.js); the browser's if none is given.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";
import { browser } from "../kit/server.js";
import { appIcon } from "./icons.js";
import { iconStyles } from "./styles-page.js";
import { language, t } from "./texts.js";
import { spokenIn } from "./titles.js";

const LINES = { small: 2, medium: 3, large: 8 };  // lines of a list widget in each size
const seen = new Map();  // what each widget showed last: shown at once when the menu is drawn anew, then looked at again

// A title as a contract gives it: a text, or one per language (titles.js).
export const spoken = (title) => spokenIn(title, language);

export class EfexWidget extends LitElement {
  static properties = { spec: { attribute: false }, go: { attribute: false }, data: { state: true }, failed: { state: true } };
  static styles = [iconStyles, css`
    :host { display: block; width: 100%; height: 100%; border-radius: 22px; overflow: hidden; color: var(--ink); text-shadow: none;
      background: radial-gradient(120% 95% at 22% -35%, var(--glass-light) 0%, transparent 62%), linear-gradient(180deg, var(--glass) 0%, var(--glass) 55%, var(--glass-shade) 100%);
      backdrop-filter: blur(22px) saturate(1.8) brightness(1.04); -webkit-backdrop-filter: blur(22px) saturate(1.8) brightness(1.04);
      box-shadow: 0 8px 22px rgb(0 0 0 / 0.18), inset 0 0 0 0.5px var(--glass-edge), inset 0 0 14px var(--glass-glow), inset 0 1.5px 1px -0.5px var(--glass-shine); }
    .face { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 10px; height: 100%; box-sizing: border-box; padding: 14px 15px; text-align: left;
      font: inherit; color: inherit; background: none; border: 0; width: 100%; cursor: pointer; }
    .head { display: flex; align-items: center; gap: 7px; min-width: 0; font-size: 0.78rem; font-weight: 600; color: var(--muted); }
    .head .app-icon.small { flex: none; width: 20px; border-radius: 6px; font-size: 0.7rem; }
    .head span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .head .more { margin-left: auto; flex: none; font-weight: 500; }
    .value { font-size: 2.6rem; font-weight: 700; line-height: 1.1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .number { display: grid; grid-auto-rows: max-content; align-content: end; gap: 4px; min-height: 0; min-width: 0; overflow: hidden; }
    /* Words too long for a widget are cut, never drawn over its title or out of it. */
    .value, .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .number .detail { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
    :host([size="small"]) .number .detail { -webkit-line-clamp: 1; line-clamp: 1; }  /* a small one has room for one line under its label */
    .label { font-weight: 600; }
    .detail, .empty { color: var(--muted); font-size: 0.8rem; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; align-content: start; gap: 2px; min-height: 0; overflow: hidden; }
    li button { display: grid; width: 100%; text-align: left; font: inherit; color: inherit; background: none; border: 0; padding: 5px 7px; margin: 0 -7px; border-radius: 9px; cursor: pointer; min-width: 0; }
    li button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    li button .title { font-size: 0.88rem; font-weight: 500; }
    li .detail { font-size: 0.74rem; }
    .empty { align-self: center; justify-self: center; text-align: center; }
    @media (hover: hover) { li button:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); } }
    :host([size="medium"]) .value, :host([size="large"]) .value { font-size: 3.2rem; }
    /* A value of many signs, as a time or a sum, is written smaller so it is read whole; only then is it cut. */
    .value.long { font-size: 1.75rem; } .value.longer { font-size: 1.25rem; }
    :host([size="medium"]) .value.longer, :host([size="large"]) .value.longer { font-size: 2.2rem; }
    :host([size="medium"]) .value.long, :host([size="large"]) .value.long { font-size: 3.2rem; }`];

  connectedCallback() {
    super.connectedCallback();
    this.follow();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.unwatch?.();
    this.followed = "";
  }

  // The page may hand this element another widget (lit keeps elements by their place): then it shows that one.
  willUpdate(changed) {
    if (changed.has("spec")) this.follow();
  }

  follow() {
    if (!this.spec || !this.isConnected) return;  // the picture of a widget that is carried shows only its glass
    this.setAttribute("size", this.spec.size);
    const which = `${this.spec.url} ${this.spec.key}`;
    if (which === this.followed) return;
    this.unwatch?.();
    Object.assign(this, { followed: which, data: seen.get(which) || null, failed: false });
    this.load();
    const workspace = this.spec.app.name === "_";  // what waits in the inbox may come from any app
    this.unwatch = (this.server || browser).watch(workspace ? null : this.spec.url, () => this.load());
  }

  async load() {
    const { url, key } = this.spec;
    const which = this.followed;
    try {
      const answer = await (this.server || browser).fetch(`${url}api/widgets/${key.split(":")[1]}`);
      if (!answer.ok) throw new Error(answer.statusText);
      const data = await answer.json();
      seen.set(which, data);
      if (which === this.followed) Object.assign(this, { data, failed: false });  // not an answer for a widget it no longer shows
    } catch {
      if (which === this.followed) this.failed = true;
    }
  }

  open(event, place) {
    event.stopPropagation();
    this.go?.(place || "", this);
  }

  get number() {
    const { value, label, detail } = this.data;
    const length = value.length > 9 ? "longer" : value.length > 5 ? "long" : "";
    return html`<div class="number"><span class="value ${length}">${value || "–"}</span>${label ? html`<span class="label">${label}</span>` : nothing}
      ${detail ? html`<span class="detail">${detail}</span>` : nothing}</div>`;
  }

  get list() {
    const { items = [], more = 0, empty } = this.data;
    const shown = items.slice(0, LINES[this.spec.size] || 3);
    if (!shown.length) return html`<span class="empty">${t(empty || "Nothing here.")}</span>`;
    return html`<ul>${shown.map((item) => html`<li><button @click=${(event) => this.open(event, item.open || this.data.open)}>
        <span class="title">${item.title}</span>${item.detail ? html`<span class="detail">${item.detail}</span>` : nothing}</button></li>`)}</ul>`;
  }

  // How many lines of a list are not in sight: said beside its title, where it always fits.
  get left() {
    if (this.spec.template !== "list" || !this.data?.items) return 0;
    const { items, more = 0 } = this.data;
    return more + items.length - Math.min(items.length, LINES[this.spec.size] || 3);
  }

  render() {
    if (!this.spec) return nothing;
    const { app, title } = this.spec;
    const body = this.failed ? html`<span class="empty">${t("Not available right now.")}</span>`
      : !this.data ? nothing : this.spec.template === "number" ? this.number : this.list;
    return html`<div class="face" role="link" tabindex="-1" @click=${(event) => this.open(event, this.data?.open)}>
      <div class="head">${appIcon(app, "small")}<span>${spoken(title)}</span>
        ${this.left ? html`<span class="more">${t("{n} more").replace("{n}", this.left)}</span>` : nothing}</div>${body}</div>`;
  }
}

if (!customElements.get("efex-widget")) customElements.define("efex-widget", EfexWidget);
