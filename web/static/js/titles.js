// A title as a contract gives it (app.json): a text, or one per language, e.g. {"en": "Due today", "de": "Fällig
// heute"}. A page reads it in its reader's language; one that is missing is read in English, else in the first
// there is. Always a text, so whoever draws it need not ask which of the two it was given.
export const spokenIn = (title, language) => (title && typeof title === "object"
  ? String(title[language] || title.en || Object.values(title)[0] || "") : String(title ?? ""));
