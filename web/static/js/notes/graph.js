// <wissen-graph>: the notes as a living picture. Points are dragged, the field is moved and zoomed, the
// note under the pointer lights what it is linked with, and what is typed lights the notes that fit.
// Properties: graph { nodes, lines } · centre (id of the open note; not "focus", which every element has as a method) · near (only the focus and its
// neighbours) · query · alone, missing (whether such notes are shown). Events: "open" { id }, "write" { title }.
import { LitElement, css, html, nothing } from "../../kit/vendor/lit.js";
import { paint, radius } from "./graph-draw.js";
import { AT_REST, Simulation } from "./graph-sim.js";
import { CLOSEST, WIDEST, frame } from "./graph-view.js";
import { icon } from "./icons.js";
import { t } from "./texts.js";

const COLOURS = { accent: "--accent", link: "--link", node: "--node", line: "--line", ink: "--ink", muted: "--muted", ground: "--graph" };

export class WissenGraph extends LitElement {
  static properties = { graph: { attribute: false }, centre: {}, near: { type: Boolean }, query: {}, alone: { type: Boolean }, missing: { type: Boolean } };
  static styles = css`
    :host { display: block; position: relative; min-height: 0; background: var(--graph); touch-action: none; }
    :host([near]) { touch-action: pan-y; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; }
    canvas.over { cursor: pointer; } canvas.held { cursor: grabbing; }
    .zoom { position: absolute; right: 12px; bottom: 12px; display: grid; gap: 6px; }
    svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
    `;

  constructor() {
    super();
    Object.assign(this, { graph: { nodes: [], lines: [] }, centre: "", near: false, query: "", alone: true, missing: true });
    Object.assign(this, { sim: new Simulation(), view: { x: 0, y: 0, k: 1 }, hover: "", moved: false, own: false, shown: { nodes: [], lines: [] } });
  }

  firstUpdated() {
    this.canvas = this.renderRoot.querySelector("canvas");
    this.sized = new ResizeObserver(() => this.draw());
    this.sized.observe(this);
    this.scheme = matchMedia("(prefers-color-scheme: dark)");
    addEventListener("schemechange", this.chosen = () => this.draw());  // a host chose light or dark itself
    this.scheme.addEventListener("change", this.redraw = () => this.draw());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.sized?.disconnect();
    this.scheme?.removeEventListener("change", this.redraw);
    removeEventListener("schemechange", this.chosen);
    cancelAnimationFrame(this.frame);
  }

  // What of the graph is shown: everything that passes the filters, or the open note with its neighbours.
  visible() {
    const pass = (node) => (this.missing || !node.missing) && (this.alone || node.weight > 0 || node.id === this.centre);
    let nodes = this.graph.nodes.filter(pass);
    if (this.near) {
      const around = new Set([this.centre, ...this.graph.lines.filter(([from, to]) => from === this.centre || to === this.centre).flat()]);
      nodes = nodes.filter((node) => around.has(node.id));
    }
    const ids = new Set(nodes.map((node) => node.id));
    return { nodes, lines: this.graph.lines.filter(([from, to]) => ids.has(from) && ids.has(to)) };
  }

  willUpdate(changed) {
    if (!["graph", "near", "alone", "missing"].some((name) => changed.has(name)) && !(this.near && changed.has("centre"))) return;
    this.shown = this.visible();
    this.sim.set(this.shown.nodes, this.shown.lines);
    if (this.near) return this.around();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) this.sim.settle();
    else for (let step = 0; step < 70; step += 1) this.sim.step();  // the first picture is already untangled; the rest settles in sight
  }

  // Beside a note: a ring around it, and the picture finds its frame again.
  around() {
    this.sim.ring(this.centre);
    this.own = false;
  }

  updated() {
    this.run();
  }

  run() {
    cancelAnimationFrame(this.frame);
    const tick = () => {
      const moving = this.sim.heat > AT_REST && this.sim.step();
      if (!this.own) this.fit();
      this.draw();
      if (moving || this.dragging) this.frame = requestAnimationFrame(tick);
    };
    tick();
  }

  // Brings everything into view, unless the user has taken the view into their own hands.
  fit() {
    const box = this.sim.bounds();
    if (box && this.clientWidth) this.view = frame(box, { width: this.clientWidth, height: this.clientHeight }, this.near);
  }

  // The colours as a canvas takes them. A variable may hold light-dark(…), which only an element resolves:
  // a hidden one takes each colour in turn and says what it came to.
  colours() {
    this.probe ||= this.renderRoot.appendChild(Object.assign(document.createElement("i"), { hidden: true }));
    const resolved = (variable) => { this.probe.style.color = `var(${variable})`; return getComputedStyle(this.probe).color; };
    return Object.fromEntries(Object.entries(COLOURS).map(([name, variable]) => [name, resolved(variable)]));
  }

  draw() {
    if (!this.canvas || !this.clientWidth) return;
    const ratio = devicePixelRatio || 1;
    const size = { width: this.clientWidth, height: this.clientHeight };
    if (this.canvas.width !== Math.round(size.width * ratio)) Object.assign(this.canvas, { width: Math.round(size.width * ratio), height: Math.round(size.height * ratio) });
    paint(this.canvas.getContext("2d"), { ...this.shown, points: this.sim.points, missing: new Set(this.shown.nodes.filter((node) => node.missing).map((node) => node.id)),
      view: this.view, state: { focus: this.centre, hover: this.hover, query: this.query || "" }, colours: this.colours(), size, ratio, longest: this.near ? 15 : 22, least: this.near ? 6 : 4 });
  }

  // Where the pointer is in the graph's own measure, and the note under it.
  at(event) {
    const box = this.canvas.getBoundingClientRect();
    const [x, y] = [(event.clientX - box.left - box.width / 2 - this.view.x) / this.view.k, (event.clientY - box.top - box.height / 2 - this.view.y) / this.view.k];
    const hit = this.shown.nodes.find((node) => Math.hypot(this.sim.points.get(node.id).x - x, this.sim.points.get(node.id).y - y) <= radius(node) + 6 / this.view.k);
    return { x, y, node: hit };
  }

  down(event) {
    const { node } = this.at(event);
    this.canvas.setPointerCapture(event.pointerId);
    Object.assign(this, { dragging: node ? node.id : "field", moved: false, from: { x: event.clientX, y: event.clientY, view: { ...this.view } } });
    this.canvas.classList.add("held");
  }

  move(event) {
    const { x, y, node } = this.at(event);
    if (!this.dragging) return this.point(node);
    if (Math.hypot(event.clientX - this.from.x, event.clientY - this.from.y) > 3) this.moved = true;
    if (this.dragging === "field") Object.assign(this, { own: true, view: { ...this.view, x: this.from.view.x + event.clientX - this.from.x, y: this.from.view.y + event.clientY - this.from.y } });
    else if (this.moved) { this.own = true; this.sim.hold(this.dragging, x, y); }
    this.run();
  }

  point(node) {
    const id = node ? node.id : "";
    this.canvas.classList.toggle("over", Boolean(node));
    this.canvas.title = node ? node.title : "";
    if (id !== this.hover) { this.hover = id; this.draw(); }
  }

  up(event) {
    const [held, moved] = [this.dragging, this.moved];
    this.dragging = "";
    this.canvas.classList.remove("held");
    if (held && held !== "field") this.sim.release(held);
    const node = !moved && this.at(event).node;
    if (node) this.dispatchEvent(new CustomEvent(node.missing ? "write" : "open", { detail: { id: node.id, title: node.title } }));
    this.run();
  }

  // Closer or wider, around the point under the pointer (or the middle, from a button).
  zoom(factor, event) {
    const box = this.canvas.getBoundingClientRect();
    const [px, py] = event ? [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2] : [0, 0];
    const k = Math.min(CLOSEST, Math.max(WIDEST, this.view.k * factor));
    const by = k / this.view.k;
    Object.assign(this, { own: true, view: { k, x: px - (px - this.view.x) * by, y: py - (py - this.view.y) * by } });
    this.draw();
  }

  // Beside a note the wheel belongs to the page: only a pinch (the wheel with ctrl) comes nearer there.
  wheel(event) {
    if (this.near && !event.ctrlKey) return;
    event.preventDefault();
    this.zoom(Math.exp(-event.deltaY * 0.0022), event);
  }

  whole() {
    this.own = false;
    this.run();
  }

  render() {
    const tools = this.near ? nothing : html`<div class="zoom"><ui-button icon label=${t("Closer")} @click=${() => this.zoom(1.3)}>${icon("plus")}</ui-button>
      <ui-button icon label=${t("Wider")} @click=${() => this.zoom(1 / 1.3)}>${icon("minus")}</ui-button>
      <ui-button icon label=${t("Show everything")} @click=${() => this.whole()}>${icon("whole")}</ui-button></div>`;
    return html`<canvas role="img" aria-label=${t("Graph")} @pointerdown=${this.down} @pointermove=${this.move} @pointerup=${this.up}
      @pointerleave=${() => this.point(null)} @wheel=${this.wheel} @dblclick=${() => this.whole()}></canvas>${tools}`;
  }
}

if (!customElements.get("wissen-graph")) customElements.define("wissen-graph", WissenGraph);
