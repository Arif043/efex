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

const GERMAN = {
  "Inbox": "Eingang", "Active": "Aktiv", "from": "von", "to": "bis", "mo": "Mo", "tu": "Di", "we": "Mi", "th": "Do", "fr": "Fr", "sa": "Sa", "su": "So", "Event": "Ereignis", "Prompt": "Prompt", "Mode": "Modus", "done": "erledigt", "running": "läuft", "failed": "fehlgeschlagen", "stopped": "abgebrochen", "Waits for you": "Wartet auf dich", "Nothing waits.": "Nichts wartet.", "Automations": "Automatisierungen", "Runs": "Läufe", "Events": "Ereignisse",
  "Nothing ran yet.": "Noch nichts gelaufen.", "No event yet.": "Noch kein Ereignis.", "No app declares events.": "Keine App gibt Ereignisse an.", "Run it": "Ausführen", "No": "Nein", "Seen": "Gesehen",
  "Remove": "Entfernen", "New automation": "Neue Automatisierung", "Arguments": "Argumente", "Add": "Hinzufügen", "confirm": "mit Freigabe", "auto": "automatisch",
  "name, e.g. thank-you": "Name, z. B. dankeschoen", "Task for the agent of the workspace": "Aufgabe für den Agenten des Arbeitsbereichs", "optional condition, e.g. value>=5000": "optionale Bedingung, z. B. value>=5000",
  "during a run, started nothing": "während eines Laufs, hat nichts ausgelöst",
  "Overview": "Übersicht", "Apps": "Apps", "Open": "Öffnen", "all in order": "alles in Ordnung", "open points": "offene Punkte",
  "What should happen?": "Was soll passieren?", "The agent of this workspace knows every app and hands the work to them.": "Der Agent dieses Arbeitsbereichs kennt alle Apps und gibt die Arbeit an sie weiter.",
  "Message, e.g. a task for one of the apps": "Nachricht, z. B. eine Aufgabe für eine der Apps", "Send": "Senden", "Stop": "Stopp", "New chat": "Neuer Chat",
  "working": "arbeitet", "handed to": "weitergegeben an", "steps": "Schritte", "Allow": "Erlauben", "Deny": "Ablehnen", "The agent asks to run this:": "Der Agent möchte das ausführen:",
  "The check found open points. The agent takes care of them.": "Die Prüfung hat offene Punkte gefunden. Der Agent kümmert sich darum.", "Still open": "Weiterhin offen",
  "No app yet.": "Noch keine App.", "This folder is no workspace yet.": "Dieser Ordner ist noch kein Arbeitsbereich.", "Create workspace": "Arbeitsbereich anlegen",
  "Add an app in a terminal:": "Eine App im Terminal einhängen:", "Open the address that aios printed. It carries the key for this start.": "Öffne die Adresse, die aios ausgegeben hat. Sie enthält den Schlüssel für diesen Start.",
  "This app has no pages.": "Diese App hat keine Seiten.", "limit reached, another agent takes over": "Limit erreicht, ein anderer Agent übernimmt", "answers": "antwortet",
};
const german = (navigator.language || "en").toLowerCase().startsWith("de");
export const language = german ? "de" : "en";
export const t = (text) => (german && GERMAN[text]) || text;
