// The words of the page. English stands in the code; what is missing here is shown in English.
const GERMAN = {
  "What is to be kept?": "Was soll hinein?", "Add": "Anlegen", "Open": "Offen", "Done": "Erledigt", "Nothing here yet.": "Noch nichts da.",
  "Write the first entry above, or ask the assistant.": "Schreib oben den ersten Eintrag oder frag den Assistenten.", "Remove": "Entfernen",
  "Close": "Schließen", "Assistant": "Assistent", "What do you want to know or have done?": "Was willst du wissen oder erledigt haben?",
  "What is open?": "Was ist offen?", "Message": "Nachricht",
};
const german = (navigator.language || "en").toLowerCase().startsWith("de");
export const language = german ? "de" : "en";
export const t = (text) => (german && GERMAN[text]) || text;
