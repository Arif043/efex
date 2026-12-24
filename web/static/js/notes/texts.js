// The words of the context app. They are written in English in the code; how they read in German and Turkish
// stands in locales/, one file per language. Which language it is says kit/language.js.
import { language, locale, words } from "../../kit/language.js";

export { language, locale };
export const t = await words("context", (code) => import(`./locales/${code}.js`));
