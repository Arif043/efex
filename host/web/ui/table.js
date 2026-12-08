// <ui-table .columns=${[{ label, num }]} .rows=${[[cell, …]]} label sortable>: things side by side in columns, as a
// table of a Mac: a head of names, rows a little darker one after the other, numbers at the right. A cell is what
// it shows (words, or a template), or { show, by }: what it shows and what it is sorted by. "num": the column holds
// numbers, at the right in figures of one width. "sortable": a press on a name sorts by that column, a second press
// the other way; the head says how it is sorted. Where the table is wider than its place it scrolls sideways.
//
// The table is drawn into the element itself, not into a shadow of its own, so what stands in a cell keeps the
// styles of the page it is on (a link, a mark). Its own look comes with it into that page.
import { LitElement, css, html, nothing } from "../kit/vendor/lit.js";

const look = css`
  ui-table { display: block; overflow-x: auto; border-radius: var(--ui-box); background: var(--ui-group); box-shadow: 0 0 0 0.5px var(--ui-line);
    font: var(--ui-size)/1.4 var(--ui-font); color: var(--ui-ink); }
  ui-table table { width: 100%; border-collapse: collapse; }
  ui-table th { padding: 7px 12px; text-align: start; vertical-align: bottom; white-space: nowrap; font-size: var(--ui-small); font-weight: 600;
    color: var(--ui-muted); box-shadow: inset 0 -0.5px 0 var(--ui-line); }
  ui-table td { padding: 8px 12px; vertical-align: top; min-width: 72px; overflow-wrap: anywhere; }
  ui-table tbody tr:nth-child(even) { background: color-mix(in srgb, var(--ui-control) 40%, transparent); }
  ui-table .num { text-align: end; font-variant-numeric: tabular-nums; }
  ui-table th button { display: inline-flex; align-items: center; gap: 4px; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
  ui-table th[aria-sort] button { color: var(--ui-ink); }
  ui-table th svg { width: 9px; height: 9px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  ui-table th button:focus-visible { outline: 3px solid color-mix(in srgb, var(--ui-accent) 55%, transparent); outline-offset: 2px; border-radius: 4px; }
  @media (hover: hover) { ui-table th button:hover { color: var(--ui-ink); } }`.styleSheet;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const shown = (cell) => (cell && typeof cell === "object" && "show" in cell ? cell.show : cell);
const key = (cell) => {
  const by = cell && typeof cell === "object" && "show" in cell ? cell.by : cell;
  return by === null || by === undefined ? "" : typeof by === "number" ? by : String(by);
};
const arrow = (up) => html`<svg viewBox="0 0 10 10" aria-hidden="true"><path d=${up ? "M2 6.5 5 3.5 8 6.5" : "M2 3.5 5 6.5 8 3.5"}></path></svg>`;

export class UiTable extends LitElement {
  static properties = { columns: { attribute: false }, rows: { attribute: false }, label: {}, sortable: { type: Boolean }, by: { state: true }, up: { state: true } };

  constructor() {
    super();
    Object.assign(this, { columns: [], rows: [], label: "", by: -1, up: true });
  }

  createRenderRoot() {
    return this;
  }

  // Its look goes where it is drawn: into the shadow of the page that holds it, or the document.
  connectedCallback() {
    super.connectedCallback();
    const root = this.getRootNode();
    if (root.adoptedStyleSheets && !root.adoptedStyleSheets.includes(look)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, look];
  }

  sort(column) {
    this.up = this.by === column ? !this.up : true;
    this.by = column;
  }

  get ordered() {
    if (this.by < 0) return this.rows;
    const at = this.by;
    const order = (a, b) => {
      const [x, y] = [key(a[at]), key(b[at])];
      return typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
    };
    const sorted = [...this.rows].sort(order);
    return this.up ? sorted : sorted.reverse();
  }

  head(column, index) {
    const name = column.label ?? column;
    const sorted = this.by === index;
    const where = column.num ? "num" : "";
    if (!this.sortable) return html`<th scope="col" class=${where}>${name}</th>`;
    return html`<th scope="col" class=${where} aria-sort=${sorted ? (this.up ? "ascending" : "descending") : nothing}>
      <button type="button" @click=${() => this.sort(index)}>${name}${sorted ? arrow(this.up) : nothing}</button></th>`;
  }

  render() {
    const nums = this.columns.map((column) => Boolean(column.num));
    return html`<table aria-label=${this.label || nothing}><thead><tr>${this.columns.map((column, index) => this.head(column, index))}</tr></thead>
      <tbody>${this.ordered.map((row) => html`<tr>${row.map((cell, index) => html`<td class=${nums[index] ? "num" : ""}>${shown(cell)}</td>`)}</tr>`)}</tbody></table>`;
  }
}

if (!customElements.get("ui-table")) customElements.define("ui-table", UiTable);
