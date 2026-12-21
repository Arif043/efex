// How the workspace looks on this device: light, dark or as the system has it, and the wallpaper of the app
// menu. The browser keeps both, so each device and each person has their own. The scheme is an attribute of
// the workspace's element; the colours of the workspace and of every app inside follow it (styles.js).
export const SCHEMES = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
export const WALLS = [["land", "Landscape"], ["plain", "Plain"], ["own", "Own picture"]];
const KEYS = { scheme: "efex.scheme", wall: "efex.wall", picture: "efex.wall.picture", ink: "efex.wall.ink", tune: "efex.wall.tune." };
// How a wallpaper is shown: its size in percent, the point of it that stays in sight, how dark and how soft.
// [name, words, least, most, as it comes]. The landscape stands on its lower edge, a picture in its middle.
export const TUNES = [["zoom", "Size", 100, 300, 100], ["x", "Left to right", 0, 100, 50], ["y", "Top to bottom", 0, 100, 50], ["dark", "Darken", 0, 80, 0], ["blur", "Soften", 0, 30, 0]];
const DARK_ENOUGH = 35;  // from here on the names of the tiles are written light, whatever the picture
const LONGEST = 1920;  // a picture of the user's is kept no larger than this: it must fit into the browser's store

const kept = (key, choices, first) => (choices.some(([name]) => name === localStorage.getItem(key)) ? localStorage.getItem(key) : first);
// The tuning of one wallpaper, with what was never set as it comes.
function tuned(wall) {
  const set = JSON.parse(localStorage.getItem(KEYS.tune + wall) || "{}");
  return Object.fromEntries(TUNES.map(([name, , least, most, first]) => [name, Math.min(most, Math.max(least, Number(set[name] ?? (wall === "land" && name === "y" ? 100 : first))))]));
}
export function look() {
  const wall = kept(KEYS.wall, WALLS, "land");
  return { scheme: kept(KEYS.scheme, SCHEMES, "auto"), wall, own: Boolean(localStorage.getItem(KEYS.picture)), tune: tuned(wall) };
}

// The tuning as the styles take it (styles-wall.js).
function shown(shell, tune) {
  const values = { zoom: tune.zoom / 100, x: `${tune.x}%`, y: `${tune.y}%`, dark: tune.dark / 100, blur: `${tune.blur}px` };
  for (const [name, value] of Object.entries(values)) shell.style.setProperty(`--wall-${name}`, value);
}

// Puts the look that is kept onto the workspace's element. Called once at the start and after every change.
export function dress(shell) {
  const { scheme, wall, tune } = (shell.worn = look());  // what the settings show as chosen
  shown(shell, wall === "plain" ? { ...tune, dark: 0 } : tune);
  shell.toggleAttribute("scheme", scheme !== "auto");
  if (scheme !== "auto") shell.setAttribute("scheme", scheme);
  const picture = wall === "own" && localStorage.getItem(KEYS.picture);
  if (picture) shell.style.setProperty("--picture", `url(${JSON.stringify(picture)})`);
  else if (wall === "plain") shell.style.setProperty("--picture", "none");
  else shell.style.removeProperty("--picture");  // the landscape of the workspace, by day or by night
  const ink = wall !== "plain" && tune.dark >= DARK_ENOUGH ? "light" : picture ? localStorage.getItem(KEYS.ink) || "light" : "";
  shell.toggleAttribute("wall-ink", Boolean(ink));
  if (ink) shell.setAttribute("wall-ink", ink);
  dispatchEvent(new Event("schemechange"));  // an app that draws on a canvas takes its colours again
}

// One part of the tuning of the wallpaper that is shown; no name: everything as it comes again.
export function tune(shell, name, value) {
  const { wall, tune: now } = look();
  localStorage.setItem(KEYS.tune + wall, JSON.stringify(name ? { ...now, [name]: Number(value) } : {}));
  dress(shell);
}

export function choose(shell, what, value) {
  localStorage.setItem(KEYS[what], value);
  dress(shell);
}

// The look of one workspace, for whoever lets the user set it. target: the workspace's element, which wears it.
export class Look {
  constructor(target) {
    this.target = target;
    dress(target);
  }

  choose(what, value) {
    choose(this.target, what, value);
  }

  // One part of the tuning of the wallpaper that is shown; no name: everything as it comes again.
  tune(name, value) {
    tune(this.target, name, value);
  }

  // A picture of the user's becomes the wallpaper. Fails if it cannot be read or kept.
  own(file) {
    return ownWall(this.target, file);
  }
}

// Whether the upper part of the picture, where the tiles stand, is dark: then their names are written light.
function inkFor(canvas) {
  const small = Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
  small.getContext("2d").drawImage(canvas, 0, 0, 32, 32);
  const dots = small.getContext("2d").getImageData(0, 0, 32, 20).data;
  let light = 0;
  for (let at = 0; at < dots.length; at += 4) light += 0.2126 * dots[at] + 0.7152 * dots[at + 1] + 0.0722 * dots[at + 2];
  return light / (dots.length / 4) < 140 ? "light" : "dark";
}

// A picture of the user's becomes the wallpaper: made smaller, kept by the browser, never sent anywhere.
export async function ownWall(shell, file) {
  const picture = await createImageBitmap(file);
  const by = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * by), height: Math.round(picture.height * by) });
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  localStorage.setItem(KEYS.picture, canvas.toDataURL("image/jpeg", 0.82));
  localStorage.setItem(KEYS.ink, inkFor(canvas));
  choose(shell, "wall", "own");
}
