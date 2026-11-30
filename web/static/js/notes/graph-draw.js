// Draws the graph on a canvas. State is line form, not colour alone: a link that exists is a solid line,
// one to a note not written yet is dashed; a note alone is hollow, one not written is hollow and dashed.
const STEPS = [[0, 4], [2, 5.5], [5, 7.5], [10, 10], [Infinity, 13]];  // links of a note -> radius of its point
const NAMES_FROM = 0.75;  // below this zoom only the notes that matter carry their name

export const radius = (node) => STEPS.find(([upTo]) => node.weight <= upTo)[1];
const short = (title, most) => (title.length > most ? `${title.slice(0, most - 1)}…` : title);

// What stands out: nothing (null), or { ids, dim }. Under the pointer or while searching the rest steps
// back (dim); the open note only marks its own links, and everything else stays as it is.
export function lit(nodes, lines, state) {
  const words = state.query.trim().toLowerCase();
  if (words) return { ids: new Set(nodes.filter((node) => node.title.toLowerCase().includes(words)).map((node) => node.id)), dim: true };
  const centre = state.hover || state.focus;
  if (!centre) return null;
  const near = lines.filter(([from, to]) => from === centre || to === centre);
  return { ids: new Set([centre, ...near.flat()]), dim: Boolean(state.hover), centre };
}

// A line stands out if it joins two notes that fit the search, or touches the note in the middle.
const strong = (shown, from, to) => Boolean(shown) && shown.ids.has(from) && shown.ids.has(to) && (!shown.centre || from === shown.centre || to === shown.centre);

function drawLines(ctx, scene, shown) {
  for (const [from, to] of scene.lines) {
    const [a, b] = [scene.points.get(from), scene.points.get(to)];
    const marked = strong(shown, from, to);
    ctx.globalAlpha = shown?.dim && !marked ? 0.18 : 1;
    ctx.strokeStyle = marked ? scene.colours.link : scene.colours.line;
    ctx.lineWidth = (marked ? 1.6 : 1.1) / scene.view.k;
    ctx.setLineDash(scene.missing.has(to) || scene.missing.has(from) ? [5 / scene.view.k, 4 / scene.view.k] : []);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawPoint(ctx, scene, node, shown) {
  const at = scene.points.get(node.id);
  const [here, hollow] = [node.id === scene.state.focus, node.missing || node.weight === 0];
  const colour = here ? scene.colours.accent : shown?.dim && shown.ids.has(node.id) ? scene.colours.link : scene.colours.node;
  ctx.globalAlpha = shown?.dim && !shown.ids.has(node.id) ? 0.22 : 1;
  ctx.beginPath(); ctx.arc(at.x, at.y, drawn(scene, node) + (node.id === scene.state.hover ? 1.5 : 0), 0, Math.PI * 2);
  ctx.lineWidth = 1.6 / scene.view.k;
  ctx.setLineDash(node.missing ? [3 / scene.view.k, 3 / scene.view.k] : []);
  ctx.fillStyle = hollow ? scene.colours.ground : colour; ctx.strokeStyle = colour;
  ctx.fill();
  if (hollow) ctx.stroke();
  ctx.setLineDash([]);
}

function named(scene, node, shown) {
  if (shown?.dim) return shown.ids.has(node.id);
  return scene.view.k >= NAMES_FROM || scene.nodes.length <= 30 || Boolean(shown?.ids.has(node.id));
}

// A title is a sentence: it breaks between words onto two lines and is cut only after that.
function wrap(title, most) {
  const lines = [""];
  for (const word of title.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (!last || `${last} ${word}`.length <= most) lines[lines.length - 1] = last ? `${last} ${word}` : word;
    else lines.push(word);
  }
  return lines.length > 2 ? [short(lines[0], most + 4), `${lines[1].slice(0, most - 1)}…`] : lines.map((line) => short(line, most + 4));
}

// How big a note is drawn: by its links, never under the least of the picture, the open note a step more.
// Seen from far a point keeps its size on the screen, so a wide picture is not a picture of dust.
const drawn = (scene, node) => Math.max(radius(node), scene.least + (node.id === scene.state.focus ? 3 : 0)) / Math.min(scene.view.k, 1);

// Where a name would stand, in the units of the picture.
function nameBox(ctx, scene, node) {
  const [at, lines, k] = [scene.points.get(node.id), wrap(node.title, scene.longest), scene.view.k];
  ctx.font = `${node.id === scene.state.focus ? 600 : 400} ${12 / k}px -apple-system, system-ui, sans-serif`;
  const wide = Math.max(...lines.map((line) => ctx.measureText(line).width)) + 8 / k;
  return { lines, font: ctx.font, x: at.x, left: at.x - wide / 2, right: at.x + wide / 2, top: at.y + drawn(scene, node) + 4 / k, high: (lines.length * 14 + 2) / k };
}

const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.top + b.high && b.top < a.top + a.high;
const first = (scene, node) => (node.id === scene.state.hover ? 2 : node.id === scene.state.focus ? 1 : 0);

// Names never lie on each other: the note under the pointer and the open one come first, then the notes
// with the most links; a name that finds no room stays away until the picture is nearer.
function drawNames(ctx, scene, shown) {
  const placed = [];
  const order = scene.nodes.filter((node) => named(scene, node, shown)).sort((a, b) => first(scene, b) - first(scene, a) || b.weight - a.weight);
  ctx.globalAlpha = 1; ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (const node of order) {
    const box = nameBox(ctx, scene, node);
    if (placed.some((other) => overlap(box, other))) continue;
    placed.push(box);
    ctx.font = box.font;
    ctx.fillStyle = first(scene, node) || shown?.ids.has(node.id) ? scene.colours.ink : scene.colours.muted;
    ctx.strokeStyle = scene.colours.ground; ctx.lineWidth = 3.5 / scene.view.k; ctx.lineJoin = "round";
    box.lines.forEach((line, row) => {
      const y = box.top + (2 + row * 14) / scene.view.k;
      ctx.strokeText(line, box.x, y);  // a rim in the colour of the ground: a line behind a name does not cross it out
      ctx.fillText(line, box.x, y);
    });
  }
}

// scene: { nodes, lines, points, missing (ids), view { x, y, k }, state { focus, hover, query }, colours, size, ratio, longest (letters in a line of a name), least (radius) }
export function paint(ctx, scene) {
  const shown = lit(scene.nodes, scene.lines, scene.state);
  ctx.setTransform(scene.ratio, 0, 0, scene.ratio, 0, 0);
  ctx.clearRect(0, 0, scene.size.width, scene.size.height);
  ctx.translate(scene.size.width / 2 + scene.view.x, scene.size.height / 2 + scene.view.y);
  ctx.scale(scene.view.k, scene.view.k);
  drawLines(ctx, scene, shown);
  for (const node of scene.nodes) drawPoint(ctx, scene, node, shown);
  drawNames(ctx, scene, shown);
  ctx.globalAlpha = 1;
}
