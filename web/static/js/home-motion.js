// How the app menu moves: tiles glide to their new places when their order changes, and a folder opens out of
// its tile and closes back into it. Whoever asked the system for less motion gets none: everything is at once
// where it belongs.
const EASE = "cubic-bezier(0.2, 0.9, 0.3, 1)";
const GLIDE_MS = 340;
const OPEN_MS = 360;
const CLOSE_MS = 230;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const tilesOf = (root) => [...root.querySelectorAll(".tiles > [data-id]")];
const middle = (box) => [box.left + box.width / 2, box.top + box.height / 2];

// Where every tile stands now, by its name. Taken before the order changes.
export const places = (root) => new Map(tilesOf(root).map((tile) => [tile.dataset.id, tile.getBoundingClientRect()]));

// After the order changed: every tile that stands elsewhere now glides there from where it stood before.
export function glide(root, before) {
  if (calm()) return;
  for (const tile of tilesOf(root)) {
    const [was, now] = [before.get(tile.dataset.id), tile.getBoundingClientRect()];
    const [dx, dy] = was ? [was.left - now.left, was.top - now.top] : [0, 0];
    if (dx || dy) tile.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: GLIDE_MS, easing: EASE });
  }
}

// The panel as small as the tile and lying on it: where an opening begins and a closing ends.
function onTile(panel, tile) {
  const [to, [x, y], [tx, ty]] = [panel.getBoundingClientRect(), middle(panel.getBoundingClientRect()), middle(tile)];
  return { transform: `translate(${tx - x}px, ${ty - y}px) scale(${tile.width / to.width})`, opacity: 0.3 };
}

// The folder opens out of its tile. tile: where that tile stands, or nothing if it is not in sight.
export function unfold(panel, tile) {
  if (calm() || !panel || !tile) return;
  panel.animate([onTile(panel, tile), { transform: "none", opacity: 1 }], { duration: OPEN_MS, easing: EASE });
  panel.parentElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OPEN_MS * 0.6, easing: "ease-out" });
}

// The folder closes back into its tile. Resolves when it is gone from sight.
export function fold(panel, tile) {
  if (calm() || !panel || !tile) return Promise.resolve();
  const closing = { duration: CLOSE_MS, easing: "cubic-bezier(0.4, 0, 0.8, 0.4)", fill: "forwards" };
  panel.parentElement.animate([{ opacity: 1 }, { opacity: 0 }], closing);
  return panel.animate([{ transform: "none", opacity: 1 }, onTile(panel, tile)], closing).finished.catch(() => {});
}
