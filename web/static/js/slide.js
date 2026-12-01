// Switching between the places of the dock slides, as between the desktops of a Mac: what was shown
// leaves to one side while what comes arrives from the other. The side follows the order in the dock.
const MS = 520;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const across = (from, to) => [{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }];

// leaving, arriving: the two elements. forward: the new place stands further right in the dock.
// shown: () => the element that is shown now, asked again when the slide has ended.
export function slide(leaving, arriving, forward, shown) {
  if (!leaving || !arriving || leaving === arriving || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const moving of [...leaving.getAnimations(), ...arriving.getAnimations()]) moving.cancel();
  const way = forward ? 1 : -1;
  Object.assign(leaving, { hidden: false, inert: true });  // it stays in sight until it has left
  arriving.animate(across(100 * way, 0), { duration: MS, easing: EASE });
  leaving.animate(across(0, -100 * way), { duration: MS, easing: EASE }).finished.then(() => {
    leaving.inert = false;
    if (shown() !== leaving) leaving.hidden = true;  // unless someone came back to it meanwhile
  }, () => { leaving.inert = false; });
}
