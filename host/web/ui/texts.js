// The words the design system says itself: those of Spotlight, and what a widget names a control until the page
// that uses it says otherwise ("Close", "Today"). They are written in English in the code; how they read in German
// and Turkish stands in locales/, one file per language. Which language it is says kit/language.js.
import { language, locale, words } from "../kit/language.js";

export { language, locale };
export const t = await words("ui", (code) => import(`./locales/${code}.js`));
