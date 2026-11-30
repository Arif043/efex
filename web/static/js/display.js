// The part of the settings that says how the workspace looks and moves on this device: light or dark, the
// wallpaper, and the dock. Built from the widgets of the design system (ui/).
import { html, nothing } from "../kit/vendor/lit.js";
import { DOCK_MODES, setDock } from "./dock.js";
import { SCHEMES, TUNES, WALLS, choose, ownWall, tune } from "./look.js";
import { t } from "./texts.js";

const worded = (choices) => choices.map(([value, text]) => [value, t(text)]);
const pick = (name, choices, chosen, change) => html`<ui-select label=${t(name)} .options=${worded(choices)} .value=${chosen}
  @change=${(event) => change(event.target.value)}></ui-select>`;

async function taken(shell, event) {
  const [file] = event.target.files;
  event.target.value = "";
  if (file) await ownWall(shell, file).catch(() => { shell.problem = t("This picture could not be used. Try a smaller one."); });
  shell.requestUpdate();
}

function wall(shell) {
  const walls = WALLS.filter(([name]) => name !== "own" || shell.worn.own);
  return html`${pick("Wallpaper", walls, shell.worn.wall, (value) => { choose(shell, "wall", value); shell.requestUpdate(); })}
    <ui-button @click=${(event) => event.currentTarget.nextElementSibling.click()}>${t("Choose a picture")}</ui-button>
    <input type="file" accept="image/*" hidden @change=${(event) => taken(shell, event)}>`;
}

// The wallpaper as it will look, small, and beside it what the user can set about it.
function tuning(shell) {
  if (shell.worn.wall === "plain") return nothing;
  const set = (name, value) => { tune(shell, name, value); shell.requestUpdate(); };
  const slider = ([name, text, least, most]) => html`<label>${t(text)}<ui-slider label=${t(text)} min=${least} max=${most} .value=${shell.worn.tune[name]}
    @input=${(event) => set(name, event.target.value)}></ui-slider></label>`;
  return html`<ui-row wide><div class="tune"><div class="wall preview" aria-hidden="true"><i></i></div>
    <div class="sliders">${TUNES.map(slider)}<ui-button kind="quiet" @click=${() => set("", 0)}>${t("Reset")}</ui-button></div></div></ui-row>`;
}

export function display(shell) {
  const scheme = pick("Appearance", SCHEMES, shell.worn.scheme, (value) => { choose(shell, "scheme", value); shell.requestUpdate(); });
  const dock = pick("Dock", DOCK_MODES, shell.dockMode, (value) => setDock(shell, value));
  const foot = `${t("Hidden, the dock comes up when the pointer meets the bottom edge. On a device without a pointer it always stays.")} ${t("A picture of your own stays in this browser. All of this applies to this browser only.")}`;
  return html`<ui-group heading=${t("Display")} foot=${foot}><ui-row label=${t("Appearance")}>${scheme}</ui-row>
    <ui-row label=${t("Wallpaper")}>${wall(shell)}</ui-row>${tuning(shell)}<ui-row label=${t("Dock")}>${dock}</ui-row></ui-group>`;
}
