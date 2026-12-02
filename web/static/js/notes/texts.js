// The words of the app, in English and German. The language follows the browser.
const GERMAN = {
  "Chat with the agent": "Chat mit dem Agenten", "About": "Zu", "Message to the agent, e.g. something to note": "Nachricht an den Agenten",
  "What should the knowledge base know?": "Was soll die Wissensbasis wissen?",
  "Ask what is known, or say what to write down. The agent keeps the rules of the Zettelkasten.": "Frag, was bekannt ist, oder sag, was notiert werden soll. Der Agent hält die Regeln des Zettelkastens ein.",
  "What do we know about ": "Was wissen wir über ", "Note that ": "Notier dir: ", "Which notes stand alone?": "Welche Notizen stehen allein?",
  "Tidy up: what is missing, what is there twice?": "Räum auf: Was fehlt, was ist doppelt?",
  "New folder": "Neuer Ordner", "Folder or Folder/Subfolder": "Ordner oder Ordner/Unterordner", "Folder": "Ordner", "Top level": "Oberste Ebene",
  "New note here": "Neue Notiz hier", "Rename or move folder": "Ordner umbenennen oder verschieben", "Name of the folder": "Name des Ordners",
  "Remove folder with what is in it": "Ordner samt Inhalt entfernen", "Remove this folder with everything in it?": "Diesen Ordner samt Inhalt entfernen?",
  "Links to them lead to nothing afterwards.": "Links auf sie führen danach ins Leere.",
  "Picture": "Bild", "Footnote": "Fußnote", "Footnotes": "Fußnoten", "Done": "Erledigt", "Open": "Offen", "Note": "Hinweis", "Tip": "Tipp",
  "Warning": "Warnung", "Important": "Wichtig", "Example": "Beispiel", "Question": "Frage", "Caution": "Vorsicht", "Danger": "Gefahr", "Quote": "Zitat",
  "Notes": "Notizen", "Search": "Suchen", "New note": "Neue Notiz", "Title of the new note": "Titel der neuen Notiz", "Add": "Anlegen", "Cancel": "Abbrechen", "Remove": "Entfernen",
  "This workspace has no knowledge base yet.": "Dieser Arbeitsbereich hat noch keine Wissensbasis.", "Create knowledge base": "Wissensbasis anlegen",
  "No note yet.": "Noch keine Notiz.", "Nothing found.": "Nichts gefunden.", "Choose a note or write a new one.": "Wähle eine Notiz oder schreib eine neue.",
  "Write": "Schreiben", "Read": "Lesen", "Graph": "Graph", "View": "Ansicht", "Back": "Zurück", "Title": "Titel",
  "Write in Markdown. Link another note with [[Title]].": "Schreib in Markdown. Verlinke eine andere Notiz mit [[Titel]].",
  "saved": "gesichert", "saving": "sichert", "not saved": "nicht gesichert", "Link to": "Verlinken mit",
  "Linked from": "Verlinkt von", "Links to": "Verlinkt auf", "Not written yet": "Noch nicht geschrieben",
  "No note links here.": "Keine Notiz verlinkt hierher.",
  "Remove note": "Notiz entfernen", "Remove this note?": "Diese Notiz entfernen?", "Links to it will lead to nothing.": "Links auf sie führen danach ins Leere.",
  "alone": "allein", "lines": "Zeilen", "This note is empty.": "Diese Notiz ist leer.",
  "No notes to draw yet.": "Noch keine Notizen zum Zeichnen.",
  "Closer": "Näher", "Wider": "Weiter weg", "Show everything": "Alles zeigen", "Around this note": "Umgebung dieser Notiz",
  "Find in the graph": "Im Graph suchen", "Show notes alone": "Allein stehende zeigen", "Show unwritten": "Ungeschriebene zeigen", "found": "gefunden", "Nothing found.": "Nichts gefunden.",
  "Drag a note, scroll to zoom, pull the ground to move.": "Notiz ziehen, scrollen zum Zoomen, Fläche ziehen zum Verschieben.",
  "notes": "Notizen", "links": "Links",
};
const german = (navigator.language || "en").toLowerCase().startsWith("de");
export const language = german ? "de" : "en";
export const t = (text) => (german && GERMAN[text]) || text;
