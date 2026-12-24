// The words of the chat. They are written in English in the code; how they read in German and Turkish stands in
// locales/, one file per language. Which language it is says language.js.
import { language, locale, words } from "./language.js";

export { language, locale };
export const t = await words("chat", (code) => import(`./locales/${code}.js`));
