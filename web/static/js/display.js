// The part of the settings that says how the workspace looks and moves on this device: light or dark, the
// wallpaper, and the dock.
import { html, nothing } from "../kit/vendor/lit.js";
import { DOCK_MODES, setDock } from "./dock.js";
import { SCHEMES, TUNES, WALLS, choose, ownWall, tune } from "./look.js";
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

// The wallpaper as it will look, small, and beside it what the user can set about it.
function tuning(shell) {
  if (shell.worn.wall === "plain") return nothing;
  const set = (name, value) => { tune(shell, name, value); shell.requestUpdate(); };
  const slider = ([name, text, least, most]) => html`<label>${t(text)}<input type="range" min=${least} max=${most} .value=${String(shell.worn.tune[name])}
    @input=${(event) => set(name, event.target.value)}></label>`;
  return html`<div class="cell tune"><div class="wall preview" aria-hidden="true"><i></i></div>
    <div class="sliders">${TUNES.map(slider)}<button class="quiet" @click=${() => set("", 0)}>${t("Reset")}</button></div></div>`;
}

export function display(shell) {
  const scheme = pick("Appearance", SCHEMES, shell.worn.scheme, (value) => { choose(shell, "scheme", value); shell.requestUpdate(); });
  const dock = pick("Dock", DOCK_MODES, shell.dockMode, (value) => setDock(shell, value));
  return html`<section class="group"><h2>${t("Display")}</h2><div class="cells">${row("Appearance", scheme)}${row("Wallpaper", wall(shell))}${tuning(shell)}${row("Dock", dock)}</div>
    <p class="foot">${t("Hidden, the dock comes up when the pointer meets the bottom edge. On a device without a pointer it always stays.")}
      ${t("A picture of your own stays in this browser. All of this applies to this browser only.")}</p></section>`;
}
