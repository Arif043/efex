// Dragging a tile of the app menu, as on a phone's home screen. A tile that is moved a little way is lifted: a
// picture of it follows the pointer. On the pages it goes where its picture is held: the cell under the
// picture's top left corner, as near as the order allows (home.js, pages.js nearest). A tile whose picture
// rests on the picture of another tile goes into a folder with it instead. Where it would go is taken only
// once it has rested there a moment (SETTLE_MS), so the others do not slip away from under a tile that is
// only passing, and a folder is made only by holding it there a little longer (JOIN_MS). In an open folder it stands
// before or after the tile it is held over, and outside the folder it leaves it. Carried to the side of the
// pages it turns them (home.js), and the page beyond the last one is new.
//
// It is done with pointer events, so mouse, pen and finger work alike. A finger must rest a moment first:
// a quick stroke is the page being scrolled. Once it has rested, the tile grows a little to say it is held,
// and the browser is kept from scrolling the page under it (hold): a browser decides at a finger's first
// move whose gesture it is. Every element with `data-id` is a tile.
const LIFT = 8;        // pixels a pointer moves before a tile is lifted
const REST_MS = 220;   // how long a finger rests on a tile before it lifts it
const ON = 0.4;         // how near the middles of two pictures are, as a part of the picture's width, for "into"
const SETTLE_MS = 150;  // how long a place is held before the others make room for it
const JOIN_MS = 420;    // how long a picture rests on another before they make a folder

export class Drag {
  // root: () => the shadow root the tiles lie in. dropped: (id, aim, where), where: the place on the screen the
  // tile was let go at. aim: { into: id }; on the pages { page, column, row }, the cell its top left is held
  // over, as spot gives it; in an open folder { beside: id, after } for a place before or after that tile, or
  // { beside: null } for the end of the menu. side: (x) told where a carried tile is across the screen, null
  // when it is let go. aimed: (from, aim) told whenever the place it would go changes, (null, null) when it is
  // put down without going anywhere; the page shows that place. spot: ({ left, top }, id) => the cell of the
  // page in sight a picture with this top left corner is held over.
  constructor(root, dropped, side = () => {}, aimed = () => {}, spot = () => null) {
    Object.assign(this, { root, dropped, side, aimed, spot, from: null, ghost: null, aim: null, pending: null, settling: 0, last: null, done: false });
  }

  down(event) {
    const tile = event.target.closest?.("[data-id]");
    if (!tile || event.button > 0) return;
    const finger = event.pointerType === "touch";
    this.from = { tile, id: tile.dataset.id, x: event.clientX, y: event.clientY, at: performance.now(), finger,
      rested: finger ? setTimeout(() => tile.classList.add("held"), REST_MS) : 0 };
  }

  // Whether the finger has rested long enough for the tile to be its to drag.
  get held() {
    return Boolean(this.ghost) || Boolean(this.from?.finger && performance.now() - this.from.at >= REST_MS);
  }

  // A finger moves: the page stays where it is while a tile is held. Listened to as a touchmove that may say no.
  hold(event) {
    if (this.held && event.cancelable) event.preventDefault();
  }

  move(event) {
    const { from } = this;
    if (!from) return;
    if (!this.ghost) {
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < LIFT) return;
      if (from.finger && performance.now() - from.at < REST_MS) return this.end();  // a stroke, not a drag
      this.lift(event);
    }
    this.follow(event);
  }

  lift(event) {
    const { tile } = this.from;
    const box = tile.getBoundingClientRect();
    this.from.size = [box.width, box.height];
    this.ghost = tile.cloneNode(true);
    Object.assign(this.ghost.style, { position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
      margin: 0, zIndex: 50, pointerEvents: "none", listStyle: "none", gridArea: "auto" });
    this.ghost.classList.add("ghost");
    this.root().append(this.ghost);
    this.root().querySelector(".menu")?.classList.add("arranging");  // the other tiles jiggle while one is carried (styles-home.js)
    tile.classList.add("lifted");
    try {
      tile.setPointerCapture(event.pointerId);  // its moves come here even when the pointer leaves the tile
    } catch {
      // a pointer that is gone already: the drag goes on with what still arrives
    }
  }

  // Where the tile would go if it were let go here.
  aimAt(x, y) {
    const hit = this.root().elementsFromPoint(x, y).map((element) => element.closest?.("[data-id]")).find((tile) => tile && tile !== this.ghost && tile !== this.from.tile);
    const panel = this.from.tile.closest(".panel");
    const whole = (tile) => tile.classList.contains("is-folder") || tile.classList.contains("is-widget");
    if (hit && !whole(this.from.tile) && !hit.classList.contains("is-widget") && !hit.closest(".opened")) {  // nothing goes into a widget, neither a folder nor a widget into a folder
      const [picture, carried] = [(hit.querySelector(".tile-icon") || hit).getBoundingClientRect(), this.ghost.querySelector(".tile-icon").getBoundingClientRect()];
      const apart = Math.hypot(picture.left + picture.width / 2 - (carried.left + carried.width / 2), picture.top + picture.height / 2 - (carried.top + carried.height / 2));
      if (apart < picture.width * ON) return { into: hit.dataset.id, tile: hit };
    }
    if (!panel || !this.within(x, y)) {  // on the pages: where its picture is held. Out of an open folder too.
      const [width, height] = this.from.size;
      const ghost = this.ghost.getBoundingClientRect();
      return this.spot({ left: ghost.left + ghost.width / 2 - width / 2, top: ghost.top + ghost.height / 2 - height / 2 }, this.from.id) || this.aim;
    }
    if (!hit) return this.aim;  // between two tiles of the folder nothing changes
    const box = hit.getBoundingClientRect();
    return { beside: hit.dataset.id, after: (x - box.left) / box.width >= 0.5, tile: hit };
  }

  // Whether the point lies in what the tile was taken from: the pages of the menu, or the panel of an open folder.
  within(x, y) {
    const box = this.from.tile.closest(".panel, .pager").getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }

  follow(event) {
    this.last = { clientX: event.clientX, clientY: event.clientY };
    if (!this.from.tile.closest(".panel")) this.side(event.clientX);
    this.ghost.style.transform = `translate(${event.clientX - this.from.x}px, ${event.clientY - this.from.y}px) scale(1.08)`;
    const seen = this.aimAt(event.clientX, event.clientY);
    if (key(seen) === key(this.pending ?? this.aim)) return;  // still the same place: its moment goes on
    clearTimeout(this.settling);
    this.pending = key(seen) === key(this.aim) ? null : seen;
    if (this.pending) this.settling = setTimeout(() => this.settle(), seen && "into" in seen ? JOIN_MS : SETTLE_MS);
  }

  // A place held for its moment becomes where the tile goes: the page shows it.
  settle() {
    if (!this.ghost) return;
    this.aim = this.pending;
    this.pending = null;
    this.mark(this.aim);
    this.aimed(this.from, this.aim);
  }

  // The page under a carried tile turned: what it aims at is looked for again where it is.
  again() {
    if (this.ghost && this.last) this.follow(this.last);
  }

  // The tile it would go into grows. On the pages every other place is shown by the page, where the tiles make
  // room (aimed); in an open folder a bar marks the side of the tile it would stand at.
  mark(aim) {
    for (const tile of this.root().querySelectorAll(".aim-into, .aim-before, .aim-after")) tile.classList.remove("aim-into", "aim-before", "aim-after");
    if (aim && "into" in aim) aim.tile.classList.add("aim-into");
    else if (aim?.tile && this.from?.tile.closest(".panel")) aim.tile.classList.add(aim.after ? "aim-after" : "aim-before");
  }

  up() {
    if (this.pending && !("into" in this.pending)) this.aim = this.pending;  // let go at once: that place; a folder needs its moment
    const { from, aim, ghost } = this;
    const where = ghost?.querySelector(".tile-icon").getBoundingClientRect();  // where its picture was let go
    this.end(Boolean(ghost && aim));  // what makes room stays where it is till the page is drawn anew
    if (!ghost) return;
    this.done = true;  // the click that follows a drag opens nothing
    setTimeout(() => { this.done = false; });
    if (aim) this.dropped(from.id, "into" in aim ? { into: aim.into } : "page" in aim ? { page: aim.page, column: aim.column, row: aim.row } : { beside: aim.beside, after: Boolean(aim.after) }, where);
  }

  end(dropping = false) {
    if (!dropping && this.ghost) this.aimed(null, null);
    this.side(null);
    this.mark(null);
    this.ghost?.remove();
    this.root().querySelector(".menu")?.classList.remove("arranging");
    clearTimeout(this.from?.rested);
    clearTimeout(this.settling);
    this.from?.tile.classList.remove("lifted", "held");
    Object.assign(this, { from: null, ghost: null, aim: null, pending: null });
  }
}

const key = (aim) => JSON.stringify(aim ?? null, (name, value) => (name === "tile" ? undefined : value));
