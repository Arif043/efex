// The folders of the app menu, as on a phone: a tile that shows small pictures of what it holds, and opened a
// panel over the menu with its tiles and its name, which can be changed there. A tile dragged out of the panel
// goes back to the menu. `page` is the app menu (home.js), `tiles` every tile there is by its name.
import { html, nothing } from "../kit/vendor/lit.js";
import { appIcon } from "./icons.js";
import { entered } from "./lead.js";
import { t } from "./texts.js";

const SHOWN = 4;  // small pictures on a folder's tile
const waiting = (held) => held.reduce((sum, entry) => sum + (Number(entry.badge) || 0), 0);

export function folderTile(page, folder, tiles, area = "") {
  const held = folder.items.filter((id) => tiles.has(id));
  const badge = waiting(held.map((id) => tiles.get(id)));
  return html`<li data-id=${folder.id} class="is-folder" style=${area}><a class="tile" draggable="false" role="button" tabindex="0" aria-haspopup="dialog"
    @click=${() => page.unfold(folder.id)} @keydown=${entered}>
    <span class="tile-icon"><span class="stack">${held.slice(0, SHOWN).map((id) => html`<span class="held" data-held=${id}>${appIcon(tiles.get(id).app, "small")}</span>`)}</span>
      ${badge ? html`<i class="badge" aria-label=${`${badge} ${t("open")}`}>${badge}</i>` : nothing}</span>
    <span class="tile-name">${folder.name || t("Folder")}</span></a></li>`;
}

// The folder that is open. A click beside the panel or Escape closes it.
export function folderOpened(page, folder, tiles) {
  const close = (event) => { if (event.target === event.currentTarget && !page.drag.done) page.unfold(""); };
  const escape = (event) => { if (event.key === "Escape") page.unfold(""); };
  return html`<div class="opened" @click=${close} @keydown=${escape}>
    <div class="panel" role="dialog" aria-label=${folder.name || t("Folder")}>
      <input class="name" .value=${folder.name} placeholder=${t("Folder")} aria-label=${t("Name of the folder")} maxlength="30"
        @change=${(event) => page.name(folder.id, event.target.value.trim())}>
      <ul class="tiles">${folder.items.map((id) => page.tile(id, tiles.get(id)))}</ul>
    </div></div>`;
}
