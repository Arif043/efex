// How the picture is framed: everything in sight, with room for the names and for what lies over the
// ground. Beside a note the open note stays in the middle, whatever stands around it.
export const [CLOSEST, WIDEST] = [3, 0.25];
const NEAREST_FIT = 1.6;  // a few notes are not blown up to fill the field
const ROOM = { near: { side: 56, top: 24, bottom: 52 }, all: { side: 96, top: 24, bottom: 96 } };

// What must be seen, in the measure of the picture. Beside a note: as far to each side as the farthest neighbour.
function span(box, near) {
  if (!near) return box;
  const [wide, high] = [Math.max(-box.left, box.right), Math.max(-box.top, box.bottom)];
  return { left: -wide, right: wide, top: -high, bottom: high };
}

// box: the bounds of all points · size: { width, height } of the field. Returns the view { k, x, y }.
export function frame(box, size, near) {
  const [room, seen] = [near ? ROOM.near : ROOM.all, span(box, near)];
  const [wide, high] = [Math.max(size.width - 2 * room.side, 60), Math.max(size.height - room.top - room.bottom, 60)];
  const fits = Math.min(wide / (seen.right - seen.left || 1), high / (seen.bottom - seen.top || 1));
  const k = Math.min(NEAREST_FIT, Math.max(WIDEST, fits));
  return { k, x: -((seen.left + seen.right) / 2) * k, y: -((seen.top + seen.bottom) / 2) * k + (room.top - room.bottom) / 2 };
}
