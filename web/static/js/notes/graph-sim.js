// How the points of the graph find their places: they push each other away, every link pulls its two
// notes together, and all are drawn to the middle. The heat falls with every step until the picture rests.
const APART = 2400;     // how hard two notes push each other away
const TOGETHER = 0.03;  // how hard a link pulls its two notes together
const MIDDLE = 0.05;    // how hard every note is drawn to the middle, so none drifts off
const DAMPING = 0.82;   // how much of its speed a point keeps from one step to the next
const COOLING = 0.985;
const CLOSE = 30;       // two notes nearer than this push as if they were this far apart: no jump
const FASTEST = 24;     // the most a note moves in one step
const RING = { wide: 120, high: 92 };  // the ring of neighbours beside a note
export const AT_REST = 0.03;

export class Simulation {
  constructor() {
    this.points = new Map();  // id -> { x, y, vx, vy, held }
    this.lines = [];
    this.heat = 0;
  }

  // The notes and links to lay out. A note that was there keeps its place; a new one starts beside a neighbour.
  set(nodes, lines) {
    const ids = new Set(nodes.map((node) => node.id));
    for (const id of [...this.points.keys()]) if (!ids.has(id)) this.points.delete(id);
    this.lines = lines.filter(([from, to]) => ids.has(from) && ids.has(to));
    nodes.forEach((node, index) => { if (!this.points.has(node.id)) this.points.set(node.id, this.placed(node.id, index, nodes.length)); });
    this.heat = 1;
  }

  placed(id, index, count) {
    const pair = this.lines.find(([from, to]) => (from === id && this.points.has(to)) || (to === id && this.points.has(from)));
    const near = pair && this.points.get(pair[0] === id ? pair[1] : pair[0]);
    const angle = (index / Math.max(count, 1)) * Math.PI * 2;
    const far = near ? 40 : 60 + 14 * Math.sqrt(count);
    return { x: (near?.x || 0) + Math.cos(angle) * far, y: (near?.y || 0) + Math.sin(angle) * far, vx: 0, vy: 0, held: false };
  }

  push() {
    const all = [...this.points.values()];
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const [a, b] = [all[i], all[j]];
        const [x, y] = [a.x - b.x || 0.01, a.y - b.y || 0.01];
        const force = (APART / Math.max(x * x + y * y, CLOSE * CLOSE)) * this.heat;
        a.vx += x * force; a.vy += y * force; b.vx -= x * force; b.vy -= y * force;
      }
    }
  }

  pull() {
    for (const [from, to] of this.lines) {
      const [a, b] = [this.points.get(from), this.points.get(to)];
      const [x, y] = [(b.x - a.x) * TOGETHER * this.heat, (b.y - a.y) * TOGETHER * this.heat];
      a.vx += x; a.vy += y; b.vx -= x; b.vy -= y;
    }
  }

  // One step. Returns whether the picture still moves.
  step() {
    this.push();
    this.pull();
    for (const point of this.points.values()) {
      point.vx = (point.vx - point.x * MIDDLE * this.heat) * DAMPING;
      point.vy = (point.vy - point.y * MIDDLE * this.heat) * DAMPING;
      const speed = Math.hypot(point.vx, point.vy);
      if (speed > FASTEST) { point.vx *= FASTEST / speed; point.vy *= FASTEST / speed; }
      if (!point.held) { point.x += point.vx; point.y += point.vy; }
    }
    this.heat *= COOLING;
    return this.heat > AT_REST;
  }

  // For whoever wants no motion: straight to where everything rests.
  settle() {
    while (this.step());
  }

  hold(id, x, y) {
    Object.assign(this.points.get(id), { x, y, vx: 0, vy: 0, held: true });
    this.heat = Math.max(this.heat, 0.35);  // the others make room
  }

  // Beside a note: the open note in the middle, what it is linked with in a ring around it, all at rest.
  // No neighbour stands straight below the middle, where the name of the open note is.
  ring(centre) {
    const around = [...this.points.keys()].filter((id) => id !== centre);
    const first = -Math.PI / 2 + (around.length % 2 ? 0 : Math.PI / around.length);
    around.forEach((id, index) => {
      const angle = first + (index / around.length) * Math.PI * 2;
      Object.assign(this.points.get(id), { x: Math.cos(angle) * RING.wide, y: Math.sin(angle) * RING.high, vx: 0, vy: 0, held: false });
    });
    if (this.points.has(centre)) Object.assign(this.points.get(centre), { x: 0, y: 0, vx: 0, vy: 0, held: true });
    this.heat = 0;
  }

  release(id) {
    const point = this.points.get(id);
    if (point) point.held = false;
  }

  bounds() {
    const all = [...this.points.values()];
    const [xs, ys] = [all.map((point) => point.x), all.map((point) => point.y)];
    return all.length ? { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) } : null;
  }
}
