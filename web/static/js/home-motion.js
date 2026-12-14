// How the app menu moves: at the first sight of the dashboard the tiles come in from further out, the middle
// ones first, while the dock rises and the wallpaper settles; tiles glide to their new places when their order changes, a tile that goes into a
// folder shrinks into its small picture there while a new folder forms around it, a folder that is given up
// fades while its tiles fly back, and a folder opens out of its tile and closes back into it. Whoever asked the
// system for less motion gets none: everything is at once where it belongs.
const EASE = "cubic-bezier(0.2, 0.9, 0.3, 1)";
const GLIDE_MS = 340;
const OPEN_MS = 360;
const CLOSE_MS = 230;
const ARRIVE_MS = 640;
const SPREAD = 0.45;  // how much further out a tile begins, as a part of its way from the middle of the menu
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const tilesOf = (root) => [...root.querySelectorAll(".tiles > [data-id]")].filter((tile) => !tile.closest(".leaving"));
const middle = (box) => [box.left + box.width / 2, box.top + box.height / 2];
// The picture of a tile: what is compared, so a tile and its small picture in a folder can be told apart by size.
export const pictureOf = (tile) => tile.querySelector(".tile-icon").getBoundingClientRect();

// Where the picture of every tile stands now, by its name. Taken before the order changes.
export const places = (root) => new Map(tilesOf(root).map((tile) => [tile.dataset.id, pictureOf(tile)]));

// The way from where a picture stood to where it stands now, with how much larger it was.
function from(was, now) {
  const [[x, y], [wx, wy]] = [middle(now), middle(was)];
  return { transform: `translate(${wx - x}px, ${wy - y}px) scale(${was.width / now.width})` };
}

// After the order changed: every tile that stands elsewhere now glides there from where it stood before.
export function glide(root, before) {
  if (calm()) return;
  for (const tile of tilesOf(root)) {
    const [was, now] = [before.get(tile.dataset.id), pictureOf(tile)];
    const [dx, dy] = was ? [was.left - now.left, was.top - now.top] : [0, 0];
    if (dx || dy) tile.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: GLIDE_MS, easing: EASE });
  }
}

// After the order changed: a tile that went into a folder shrinks from where it stood into its small picture on
// the folder's tile, and a folder that is new forms around what it holds.
export function gather(root, before) {
  if (calm()) return;
  for (const folder of root.querySelectorAll(".pager > .tiles > .is-folder")) {
    if (!before.has(folder.dataset.id)) folder.querySelector(".stack").animate([{ transform: "scale(0.82)" }, { transform: "none" }], { duration: GLIDE_MS, easing: EASE });
    for (const small of folder.querySelectorAll("[data-held]")) {
      const was = before.get(small.dataset.held);
      if (was) small.animate([from(was, small.getBoundingClientRect()), { transform: "none" }], { duration: GLIDE_MS, easing: EASE });
    }
  }
}

// A folder that is given up while it is open: a picture of its panel stays for a moment and fades, so its tiles
// are seen flying back to the menu instead of the panel being gone at once.
export function vanish(overlay) {
  if (calm() || !overlay) return;
  const leaving = overlay.cloneNode(true);
  leaving.classList.add("leaving");
  overlay.getRootNode().append(leaving);  // beside what the page draws, so drawing it anew leaves the picture alone
  leaving.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, easing: "ease-out" }).finished.then(() => leaving.remove(), () => leaving.remove());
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

// The first sight of the menu: every tile comes in from further out and a little larger, those in the middle
// first, and the title fades in. A menu that is not in sight stays as it is.
export function arrive(root) {
  const menu = root.querySelector(".menu")?.getBoundingClientRect();
  if (calm() || !menu?.width) return;
  const [mx, my] = middle(menu);
  for (const tile of tilesOf(root)) {
    const [x, y] = middle(tile.getBoundingClientRect());
    const far = Math.hypot(x - mx, y - my);
    tile.animate([{ transform: `translate(${(x - mx) * SPREAD}px, ${(y - my) * SPREAD}px) scale(1.25)`, opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: ARRIVE_MS, delay: 80 + far * 0.35, easing: EASE, fill: "backwards" });
  }
  root.querySelector("h1")?.animate([{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], { duration: ARRIVE_MS, easing: "ease-out" });
}

// The first sight of the dashboard around the menu: the dock rises from below, the wallpaper settles from a little nearer.
export function rise(root) {
  if (calm()) return;
  root.querySelector(".dock")?.animate([{ translate: "0 140%", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: ARRIVE_MS, delay: 220, easing: EASE, fill: "backwards" });
  root.querySelector(".wall i")?.animate([{ scale: 1.08 }, { scale: 1 }], { duration: ARRIVE_MS * 1.6, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
}
