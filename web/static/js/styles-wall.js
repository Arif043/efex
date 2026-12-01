// The wallpaper: one picture behind the app menu, filling the window. The user sets how large
// it is, which part of it shows, how dark and how soft it is (look.js puts these as variables on the
// workspace's element). The same rules draw the small preview in the settings.
import { css } from "../kit/vendor/lit.js";

// The picture itself, also for the small preview in the settings. Its variables come from the workspace's element.
export const wallPicture = css`
.wall { position: absolute; inset: 0; z-index: 0; overflow: hidden; background: var(--wall); }
/* The picture: it covers the field, and grows from the point of it the user chose to keep in sight. */
.wall i { position: absolute; inset: calc(var(--wall-blur) * -2); background: var(--picture) no-repeat var(--wall-x) var(--wall-y) / cover;
  transform: scale(var(--wall-zoom)); transform-origin: var(--wall-x) var(--wall-y); filter: blur(var(--wall-blur)); }
.wall::after { content: ""; position: absolute; inset: 0; background: rgb(0 0 0 / var(--wall-dark)); }
.wall.preview { position: relative; inset: auto; width: 100%; aspect-ratio: 16 / 10; border-radius: 10px; }
.sliders { display: grid; gap: 10px; flex: 1; }
.sliders label { display: grid; grid-template-columns: minmax(96px, 30%) 1fr; align-items: center; gap: 12px; }
.sliders ui-button { justify-self: end; }
.tune { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 1fr); gap: 16px; align-items: start; padding: 4px 0; }
@media (max-width: 620px) { .tune { grid-template-columns: minmax(0, 1fr); } }
`;

// Where the workspace puts it: behind the app menu. Here the tuning has its values as it comes.
export const wallStyles = css`
:host { --wall-zoom: 1; --wall-x: 50%; --wall-y: 100%; --wall-dark: 0; --wall-blur: 0px; }
.screen { z-index: 1; }
/* The wallpaper is the ground of the app menu, also while the menu slides away or comes back: a ground of its
   own would cover the picture for the length of the slide. */
.aios .page.home { background: none; }
/* Where no menu is in sight the wallpaper is not drawn at all: a page that slides in is sometimes shown before
   the browser has painted it, and for that moment the picture would flash through it. Then only the ground of
   the workspace lies behind, in the colour of the pages. data-wall: the menu still slides away (slide.js). */
.aios:not(.at-home):not([data-wall]) .wall { visibility: hidden; }
`;
