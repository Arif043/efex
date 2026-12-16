// Smooth scrolling, as Lenis does it: the wheel and the trackpad do not move what scrolls at once, they move
// where it is going (its target), and every frame it glides a part of the way there. So a notched wheel scrolls
// as smoothly as a trackpad, and a stroke that follows another adds to the way still to go. A finger, the keys
// and the bar scroll as the browser does.
//
// It listens to the wheel on the whole window, so the dashboard's pages and every app mounted in it glide alike,
// in and out of shadow roots. What it scrolls is the nearest element under the pointer that can still scroll the
// way the wheel turns; at its end the wheel goes on to the one around it. Where none can, the wheel is kept all
// the same: at an end it stops softly, without the browser's jump or bounce, as Lenis does. It leaves
// alone: a wheel with ctrl (a pinch, zooming), one an element took for itself (preventDefault), anything that
// snaps (the pages of the home screen), fields to write in, and every element marked `data-native-scroll`.
// Over an open modal dialog only what is in it scrolls: the page behind it stays where it is.
// Whoever asked the system for less motion scrolls as the browser does.
const DAMP = 9;     // how fast it closes in on the target, per second: about Lenis's lerp of 0.1 at 60 frames
const LINE = 16;    // pixels of a wheel that counts in lines
const REST = 0.5;   // pixels from the target where it stops

const moving = new WeakMap();  // element => { axis, target, now, set, frame, at }

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function scrolls(element, axis) {
  if (!(element instanceof Element) || element.matches("textarea, select, input, [data-native-scroll]")) return false;
  const style = getComputedStyle(element);
  const overflow = axis === "y" ? style.overflowY : style.overflowX;
  const root = element === document.scrollingElement;
  if (!root && !/(auto|scroll|overlay)/.test(overflow)) return false;
  if (style.scrollSnapType && style.scrollSnapType !== "none") return false;
  return axis === "y" ? element.scrollHeight > element.clientHeight : element.scrollWidth > element.clientWidth;
}

const most = (element, axis) => (axis === "y" ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth);
const at = (element, axis) => (axis === "y" ? element.scrollTop : element.scrollLeft);

// How far the element can still go this way.
function room(element, axis, delta) {
  const going = moving.get(element);
  const from = going?.axis === axis ? going.target : at(element, axis);
  return delta > 0 ? most(element, axis) - from > 0.5 : from > 0.5;
}

function glide(element) {
  const going = moving.get(element);
  const step = (time) => {
    if (Math.abs(at(element, going.axis) - going.set) > 2) return moving.delete(element);  // something else moved it: it is theirs
    const seconds = Math.min(0.1, (time - going.at) / 1000);
    going.at = time;
    going.now += (going.target - going.now) * (1 - Math.exp(-DAMP * seconds));
    if (Math.abs(going.target - going.now) < REST) going.now = going.target;
    element[going.axis === "y" ? "scrollTop" : "scrollLeft"] = going.now;
    going.set = at(element, going.axis);
    if (going.now === going.target) return moving.delete(element);
    going.frame = requestAnimationFrame(step);
  };
  going.at = performance.now();
  going.frame = requestAnimationFrame(step);
}

function wheeled(event) {
  if (event.defaultPrevented || event.ctrlKey || calm()) return;
  const axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey ? "x" : "y";
  const raw = axis === "y" && !event.shiftKey ? event.deltaY : event.deltaX || event.deltaY;
  if (!raw) return;
  const path = event.composedPath();
  if (path.some((element) => element instanceof Element && element.matches("textarea, select, [data-native-scroll]"))) return;
  // An open modal dialog (a sheet) is all there is: what lies behind it never scrolls with it.
  const modal = path.findIndex((one) => one instanceof Element && one.matches("dialog:modal"));
  const able = (modal < 0 ? path : path.slice(0, modal + 1)).filter((one) => scrolls(one, axis));
  if (!able.length) {  // nothing here scrolls this way: the browser does what it would, but not behind a sheet
    if (modal >= 0) event.preventDefault();
    return;
  }
  const element = able.find((one) => room(one, axis, raw));
  if (!element) {  // at the end of all of them: kept, so nothing jumps or bounces
    if (!able.some((one) => getComputedStyle(one).scrollSnapType !== "none" && getComputedStyle(one).scrollSnapType)) event.preventDefault();
    return;
  }
  // a snapping element further in keeps the wheel: the home screen's pages
  const inner = path.slice(0, path.indexOf(element));
  if (inner.some((one) => one instanceof Element && getComputedStyle(one).scrollSnapType !== "none" && getComputedStyle(one).scrollSnapType)) return;
  event.preventDefault();
  const size = axis === "y" ? element.clientHeight : element.clientWidth;
  const delta = raw * (event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? size : 1);
  let going = moving.get(element);
  if (!going || going.axis !== axis) {
    if (going) cancelAnimationFrame(going.frame);
    const now = at(element, axis);
    going = { axis, target: now, now, set: now, frame: 0, at: 0 };
    moving.set(element, going);
    glide(element);
  }
  going.target = Math.max(0, Math.min(most(element, axis), going.target + delta));
}

// Starts it once for this window.
export function smooth() {
  if (window.aiosSmooth) return;
  window.aiosSmooth = true;
  addEventListener("wheel", wheeled, { passive: false });
}
