// The words of the workspace. They are written in English in the code; how they read in German and Turkish
// stands in locales/, one file per language. Which language it is says kit/language.js: what a person chose
// for this browser, else the browser's own.
import { language, locale, words } from "../kit/language.js";

export { language, locale };
export const t = await words("workspace", (code) => import(`./locales/${code}.js`));
