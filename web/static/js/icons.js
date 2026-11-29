// The workspace's icons: line drawings in one stroke, and the tile of an app as on a phone's home screen.
import { h } from "./dom.js";

const NS = "http://www.w3.org/2000/svg";
const PATHS = {
  apps: "M4 4h6.500v6.500H4z M13.500 4H20v6.500h-6.500z M4 13.500h6.500V20H4z M13.500 13.500H20V20h-6.500z",
  agent: "M4 5.500h16v11H9.500L5 20v-3.500H4z",
  inbox: "M4 13.500l2.200-8h11.600l2.200 8 M4 13.500V19h16v-5.500 M4 13.500h4.500a3.500 3.500 0 0 0 7 0H20",
  settings: "M4 7h10 M18 7h2 M4 17h2 M10 17h10 M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0z M6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z",
  customers: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z M2.500 20c.600-3.400 3.200-5.500 6.500-5.500s5.900 2.100 6.500 5.500 M16 4.600a3.500 3.500 0 0 1 0 6.800 M18 14.800c2 .800 3.200 2.600 3.600 5.200",
  chevron: "M9 5l7 7-7 7",
  plus: "M12 5v14 M5 12h14",
  bolt: "M13 3L5 13.500h6L10 21l9-11h-6z",
};
// The system colours of the look, one per app, chosen by its name so it never changes.
const COLOURS = ["#0a84ff", "#34a853", "#ff9f0a", "#ff375f", "#5e5ce6", "#30a8c7", "#af52de"];

export function icon(name) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}

function colourOf(name) {
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return COLOURS[sum % COLOURS.length];
}

// The rounded square of an app: its drawing, or its first letter if it names none we know.
export function appIcon(app, size = "") {
  const mark = PATHS[app.icon] ? icon(app.icon) : h("span", null, (app.title || "?").slice(0, 1).toUpperCase());
  return h("span", { class: `app-icon ${size}`, style: `background: ${app.colour || colourOf(app.name)}`, "aria-hidden": "true" }, mark);
}
