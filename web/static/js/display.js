// The part of the settings that says how the workspace looks and moves on this device: light or dark, the
// wallpaper, and the dock.
import { html, nothing } from "../kit/vendor/lit.js";
import { DOCK_MODES, setDock } from "./dock.js";
import { SCHEMES, WALLS, choose, ownWall } from "./look.js";
import { t } from "./texts.js";

const pick = (name, choices, chosen, change) => html`<select class="pick" aria-label=${t(name)} @change=${(event) => change(event.target.value)}>
  ${choices.map(([value, text]) => html`<option value=${value} ?selected=${value === chosen}>${t(text)}</option>`)}</select>`;
const row = (name, control) => html`<div class="cell"><div class="what">${t(name)}</div>${control}</div>`;

async function taken(shell, event) {
  const [file] = event.target.files;
  event.target.value = "";
  if (file) await ownWall(shell, file).catch(() => { shell.problem = t("This picture could not be used. Try a smaller one."); });
  shell.requestUpdate();
}

function wall(shell) {
  const walls = WALLS.filter(([name]) => name !== "own" || shell.worn.own);
  return html`<span class="edit">${pick("Wallpaper", walls, shell.worn.wall, (value) => { choose(shell, "wall", value); shell.requestUpdate(); })}
    <label class="button">${t("Choose a picture")}<input type="file" accept="image/*" hidden @change=${(event) => taken(shell, event)}></label></span>`;
}

export function display(shell) {
  const scheme = pick("Appearance", SCHEMES, shell.worn.scheme, (value) => { choose(shell, "scheme", value); shell.requestUpdate(); });
  const dock = pick("Dock", DOCK_MODES, shell.dockMode, (value) => setDock(shell, value));
  return html`<section class="group"><h2>${t("Display")}</h2><div class="cells">${row("Appearance", scheme)}${row("Wallpaper", wall(shell))}${row("Dock", dock)}</div>
    <p class="foot">${t("Hidden, the dock comes up when the pointer meets the bottom edge. On a device without a pointer it always stays.")}
      ${t("A picture of your own stays in this browser. All of this applies to this browser only.")}</p></section>`;
}
