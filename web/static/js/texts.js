// The words of the workspace, in English and German. The language follows the browser.
const GERMAN = {
  "Apps": "Apps", "Agent": "Agent", "Views": "Ansichten", "Inbox": "Eingang", "Settings": "Einstellungen", "open": "offen",
  "No app yet. Add one in a terminal:": "Noch keine App. Im Terminal einhängen:", "No app yet.": "Noch keine App.", "Add one in a terminal:": "Im Terminal einhängen:",
  "This folder is no workspace yet.": "Dieser Ordner ist noch kein Arbeitsbereich.", "Create workspace": "Arbeitsbereich anlegen",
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
  "Event": "Ereignis", "Prompt": "Prompt", "Mode": "Modus", "Cancel": "Abbrechen", "Account": "Konto", "Signed in as": "Angemeldet als", "Sign out": "Abmelden", "Add": "Hinzufügen", "You can use": "Verwendbar",
  "Task for the agent of the workspace": "Aufgabe für den Agenten des Arbeitsbereichs", "from": "von", "to": "bis",
  "All days and no time: always active. Outside its times an event starts nothing.": "Alle Tage und keine Uhrzeit: immer aktiv. Außerhalb der Zeiten löst ein Ereignis nichts aus.",
  "Users": "Benutzer", "My account": "Mein Konto", "Administrator": "Verwalter", "User": "Benutzer", "Accounts": "Konten", "since": "seit",
  "Current password": "Aktuelles Passwort", "New password": "Neues Passwort", "Password": "Passwort", "Change password": "Passwort ändern", "Set password": "Passwort setzen",
  "A password has at least 12 characters. Changing it signs you out everywhere else.": "Ein Passwort hat mindestens 12 Zeichen. Nach der Änderung bist du überall sonst abgemeldet.",
  "Make administrator": "Zum Verwalter machen", "Take administrator away": "Verwalter entziehen", "Remove this account?": "Dieses Konto entfernen?",
  "New account": "Neues Konto", "May add and remove accounts.": "Darf Konten anlegen und entfernen.",
  "Give the password to the person yourself. They change it under My account.": "Gib der Person das Passwort selbst. Sie ändert es unter Mein Konto.",
  "An administrator adds and removes accounts.": "Ein Verwalter legt Konten an und entfernt sie.",
  "Password changed.": "Passwort geändert.", "Password set.": "Passwort gesetzt.", "Account added.": "Konto angelegt.",
  "Queue": "Warteschlange", "Events that come while the agent works wait and follow one by one.": "Ereignisse, die kommen, während der Agent arbeitet, warten und folgen nacheinander.", "waits for the agent": "wartet auf den Agenten",
  "Files": "Dateien", "No app keeps files.": "Keine App hat Dateien.", "Nothing here.": "Nichts hier.", "Close": "Schließen",
  "This file cannot be shown here.": "Diese Datei lässt sich hier nicht anzeigen.", "Only the beginning is shown.": "Es wird nur der Anfang gezeigt.",
  "mo": "Mo", "tu": "Di", "we": "Mi", "th": "Do", "fr": "Fr", "sa": "Sa", "su": "So",
};
const german = (navigator.language || "en").toLowerCase().startsWith("de");
export const language = german ? "de" : "en";
export const t = (text) => (german && GERMAN[text]) || text;
