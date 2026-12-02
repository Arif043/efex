// The folders at the side: a folder opens and closes, takes a note that is dropped on it, and can be
// renamed (or moved, by writing another path) and removed. Removing takes everything in the folder
// with it, so a folder that holds something asks first and says how much.
import { html, nothing } from "../../kit/vendor/lit.js";
import { icon } from "./icons.js";
import { t } from "./texts.js";
import { sure } from "../../ui/ask.js";

// A note is dragged by its row and dropped on a folder, or beside the folders for the top.
export const dragged = (event, note) => event.dataTransfer.setData("text/plain", note.id);
export const over = (event) => { event.preventDefault(); event.stopPropagation(); event.currentTarget.classList.add("target"); };
export const left = (event) => event.currentTarget.classList.remove("target");
export function dropped(shell, event, to) {
  over(event);
  left(event);
  const id = event.dataTransfer.getData("text/plain");
  if (id) shell.run("note-move", [id], { to });
}

// The folder as a field to type in: Enter keeps the new path, Escape or leaving the field keeps the old one.
function naming(shell, folder) {
  const done = (event) => {
    const to = event.target.value.trim();
    shell.renaming = "";
    if (to && to !== folder.path) shell.run("folder-rename", [], { folder: folder.path, to });
  };
  const leave = (event) => { if (event.type === "focusout" || event.key === "Escape") shell.renaming = ""; };
  return html`<ui-row wide><ui-input class="naming" .value=${folder.path} label=${t("Name of the folder")} @enter=${done} @keydown=${leave} @focusout=${leave}>
    <span slot="lead">${icon("folder")}</span></ui-input></ui-row>`;
}

// An empty folder goes at once; one that holds notes or folders names what would be lost first.
async function remove(shell, folder) {
  const holds = folder.count || folder.folders.length;
  const lost = `${folder.path}: ${folder.count} ${t("notes")}. ${t("Links to them lead to nothing afterwards.")}`;
  const agreed = !holds || await sure(shell, t("Remove this folder with everything in it?"), { detail: lost, yes: t("Remove"), no: t("Cancel"), bad: true });
  if (agreed) shell.run("folder-remove", [], { folder: folder.path });
}

function rename(shell, folder) {
  shell.renaming = folder.path;
  shell.updateComplete.then(() => shell.renderRoot.querySelector("ui-input.naming")?.focus());
}

function acts(shell, folder) {
  const act = (name, drawing, run) => html`<ui-button slot="actions" icon kind="quiet" label=${t(name)} @click=${run}>${icon(drawing)}</ui-button>`;
  return [act("New note here", "plus", () => { shell.adding = { folder: folder.path }; }), act("Rename or move folder", "pencil", () => rename(shell, folder)),
    act("Remove folder with what is in it", "trash", () => remove(shell, folder))];
}

function folder(shell, entry, row) {
  if (shell.renaming === entry.path) return naming(shell, entry);
  return html`<ui-fold label=${entry.name} meta=${entry.count} ?open=${!shell.closed.has(entry.path)} @toggle=${(event) => { event.stopPropagation(); shell.fold(entry.path); }}
    @dragover=${over} @dragleave=${left} @drop=${(event) => dropped(shell, event, entry.path)}>
    <span slot="lead">${icon("folder")}</span>${acts(shell, entry)}${inside(shell, entry, row)}</ui-fold>`;
}

// What lies in a folder (or at the top): its folders first, then its notes. row(shell, note, detail) draws a note.
export const inside = (shell, entry, row) => [entry.folders.map((inner) => folder(shell, inner, row)), entry.notes.map((note) => row(shell, note, ""))];

export function foldering(shell) {
  if (!shell.foldering) return nothing;
  const close = () => { shell.foldering = false; shell.problem = ""; };
  const done = async (event) => {
    const field = event.currentTarget.closest(".adding").querySelector("ui-input");
    if (field.check() && await shell.run("folder-add", [], { folder: field.value }) !== false) close();
  };
  return html`<div class="adding" @enter=${done}><ui-input required label=${t("Folder or Folder/Subfolder")} placeholder=${t("Folder or Folder/Subfolder")}></ui-input>
    <div><ui-button kind="quiet" @click=${close}>${t("Cancel")}</ui-button><ui-button kind="filled" @click=${done}>${t("Add")}</ui-button></div></div>`;
}

// Where a note lies, to choose from: the top and every folder.
export const places = (shell) => [["", t("Top level")], ...shell.folders.map((path) => [path, path])];
