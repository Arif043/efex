// How the workspace looks on this device: light, dark or as the system has it, and the wallpaper of the app
// menu. The browser keeps both, so each device and each person has their own. The scheme is an attribute of
// the workspace's element; the colours of the workspace and of every app inside follow it (styles.js).
export const SCHEMES = [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]];
export const WALLS = [["land", "Landscape"], ["plain", "Plain"], ["own", "Own picture"]];
const KEYS = { scheme: "aios.scheme", wall: "aios.wall", picture: "aios.wall.picture", ink: "aios.wall.ink" };
const LONGEST = 1920;  // a picture of the user's is kept no larger than this: it must fit into the browser's store

const kept = (key, choices, first) => (choices.some(([name]) => name === localStorage.getItem(key)) ? localStorage.getItem(key) : first);
export const look = () => ({ scheme: kept(KEYS.scheme, SCHEMES, "auto"), wall: kept(KEYS.wall, WALLS, "land"), own: Boolean(localStorage.getItem(KEYS.picture)) });

// Puts the look that is kept onto the workspace's element. Called once at the start and after every change.
export function dress(shell) {
  const { scheme, wall } = (shell.worn = look());  // what the settings show as chosen
  shell.toggleAttribute("scheme", scheme !== "auto");
  if (scheme !== "auto") shell.setAttribute("scheme", scheme);
  const picture = wall === "own" && localStorage.getItem(KEYS.picture);
  if (picture) shell.style.setProperty("--picture", `url(${JSON.stringify(picture)})`);
  else if (wall === "plain") shell.style.setProperty("--picture", "none");
  else shell.style.removeProperty("--picture");  // the landscape of the workspace, by day or by night
  shell.toggleAttribute("wall-ink", Boolean(picture));
  if (picture) shell.setAttribute("wall-ink", localStorage.getItem(KEYS.ink) || "light");
  dispatchEvent(new Event("schemechange"));  // an app that draws on a canvas takes its colours again
}

export function choose(shell, what, value) {
  localStorage.setItem(KEYS[what], value);
  dress(shell);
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
