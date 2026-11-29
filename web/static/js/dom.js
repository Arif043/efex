// Elements without a framework, and the two languages of the page.
import { host } from "./host.js";

export function h(tag, attributes, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes || {})) {
    if (value == null || value === false) continue;
    if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, name === "href" && String(value).startsWith("#/") ? host.link(String(value).slice(2)) : value);
  }
  element.append(...children.flat(Infinity).filter((child) => child != null && child !== false));
  return element;
}

// Puts the children into the target; lists are taken apart and what is missing is left out.
export function show(target, ...children) {
  target.replaceChildren(...children.flat(Infinity).filter((child) => child != null && child !== false));
}

const GERMAN = {
  "Apps": "Apps", "Agent": "Agent", "Views": "Ansichten", "Inbox": "Eingang", "Settings": "Einstellungen", "open": "offen",
  "No app yet. Add one in a terminal:": "Noch keine App. Im Terminal einhängen:", "No app yet.": "Noch keine App.", "Add one in a terminal:": "Im Terminal einhängen:",
  "This folder is no workspace yet.": "Dieser Ordner ist noch kein Arbeitsbereich.", "Create workspace": "Arbeitsbereich anlegen",
  "Open the address that aios printed. It carries the key for this start.": "Öffne die Adresse, die aios ausgegeben hat. Sie enthält den Schlüssel für diesen Start.",
  "This app has no pages.": "Diese App hat keine Seiten.",
  "What should happen?": "Was soll passieren?", "The agent of this workspace knows every app and hands the work to them.": "Der Agent dieses Arbeitsbereichs kennt alle Apps und gibt die Arbeit an sie weiter.",
  "Message, e.g. a task for one of the apps": "Nachricht, z. B. eine Aufgabe für eine der Apps",
  "Nothing waits.": "Nichts wartet.", "An automation that asks first, or an agent that needs a yes, shows up here.": "Eine Automatisierung, die erst fragt, oder ein Agent, der ein Ja braucht, erscheint hier.",
  "Task for the agent": "Aufgabe für den Agenten", "Run it": "Ausführen", "Allow": "Erlauben", "No": "Nein", "Seen": "Gesehen",
  "done": "erledigt", "running": "läuft", "failed": "fehlgeschlagen", "stopped": "abgebrochen",
  "Workspace": "Arbeitsbereich", "Name": "Name", "Folder": "Ordner", "Save": "Sichern", "Automations": "Automatisierungen", "Runs": "Läufe", "Events": "Ereignisse",
  "Remove": "Entfernen", "New automation": "Neue Automatisierung", "confirm": "mit Freigabe", "auto": "automatisch",
  "On an event of an app the agent of the workspace gets a task.": "Bei einem Ereignis einer App bekommt der Agent des Arbeitsbereichs eine Aufgabe.",
  "No app declares events.": "Keine App gibt Ereignisse an.", "during a run, started nothing": "während eines Laufs, hat nichts ausgelöst",
  "Event": "Ereignis", "Prompt": "Prompt", "Mode": "Modus", "Cancel": "Abbrechen", "Add": "Hinzufügen", "You can use": "Verwendbar",
  "Task for the agent of the workspace": "Aufgabe für den Agenten des Arbeitsbereichs", "from": "von", "to": "bis",
  "All days and no time: always active. Outside its times an event starts nothing.": "Alle Tage und keine Uhrzeit: immer aktiv. Außerhalb der Zeiten löst ein Ereignis nichts aus.",
  "mo": "Mo", "tu": "Di", "we": "Mi", "th": "Do", "fr": "Fr", "sa": "Sa", "su": "So",
};
const german = (navigator.language || "en").toLowerCase().startsWith("de");
export const language = german ? "de" : "en";
export const t = (text) => (german && GERMAN[text]) || text;
