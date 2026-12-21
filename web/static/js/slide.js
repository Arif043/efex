// Switching between the places of the dock slides, as between the desktops of a Mac: what was shown
// leaves to one side while what comes arrives from the other. The side follows the order in the dock.
const MS = 520;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// The wallpaper is drawn only while the app menu is in sight (styles-wall.js). This says that the menu still
// is, although another place is the one that is shown: it slides away, or lies under a page that grows.
const walled = (element, on) => element.closest(".efex")?.toggleAttribute("data-wall", on);

// A page is about to grow out of a tile of the app menu. The menu stays in sight under it until the page has
// grown over it, and the page itself is out of sight until it grows (grown): an app is fetched first, and for
// that moment an empty page would lie over the menu, and after it the bare wallpaper under a page that is
// still small. shown: () => whether the menu is the place that is shown now, asked again when the page has grown.
export function under(menu, page, shown) {
  if (calm() || !menu || menu === page) return;
  Object.assign(menu, { hidden: false, inert: true });
  walled(menu, true);
  page.style.visibility = "hidden";
  page.addEventListener("animationend", () => { Object.assign(menu, { inert: false, hidden: !shown() }); walled(menu, false); }, { once: true });
}

// The page is there: it comes into sight, to grow.
export const grown = (page) => { page.style.visibility = ""; };

const across = (from, to) => [{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }];

// leaving, arriving: the two elements. forward: the new place stands further right in the dock.
// shown: () => the element that is shown now, asked again when the slide has ended.
export function slide(leaving, arriving, forward, shown) {
  if (!leaving || !arriving || leaving === arriving || calm()) return;
  for (const moving of [...leaving.getAnimations(), ...arriving.getAnimations()]) moving.cancel();
  const way = forward ? 1 : -1;
  Object.assign(leaving, { hidden: false, inert: true });  // it stays in sight until it has left
  walled(arriving, leaving.classList.contains("home"));
  arriving.animate(across(100 * way, 0), { duration: MS, easing: EASE });
  leaving.animate(across(0, -100 * way), { duration: MS, easing: EASE }).finished.then(() => {
    leaving.inert = false;
    walled(arriving, false);
    if (shown() !== leaving) leaving.hidden = true;  // unless someone came back to it meanwhile
  }, () => { leaving.inert = false; });
}
