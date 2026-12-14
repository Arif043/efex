// Dragging a tile of the app menu, as on a phone's home screen. A tile that is moved a little way is lifted: a
// picture of it follows the pointer. Over the middle of another tile it will go into a folder with it, over
// its side it will stand before or after it, on the free part of a page below the tiles it goes to the end of
// that page, and anywhere else to the end of the menu, which also takes it out of an open folder. Carried to the
// side of the pages it turns them (home.js), and the page beyond the last one is new.
//
// It is done with pointer events, so mouse, pen and finger work alike. A finger must rest a moment first:
// a quick stroke is the page being scrolled. Once it has rested, the tile grows a little to say it is held,
// and the browser is kept from scrolling the page under it (hold): a browser decides at a finger's first
// move whose gesture it is. Every element with `data-id` is a tile.
const LIFT = 8;        // pixels a pointer moves before a tile is lifted
const REST_MS = 220;   // how long a finger rests on a tile before it lifts it
const MIDDLE = [0.3, 0.7];  // the part of a tile's width that means "into"

export class Drag {
  // root: () => the shadow root the tiles lie in. dropped: (id, aim, where), where: the place on the screen the
  // tile was let go at. aim: { into: id }, or { beside: id, after } for a place before or after that tile,
  // { page: number } for the end of that page, or { beside: null } for the end of the menu. side: (x) told where
  // a carried tile is across the screen, null when it is let go. aimed: (from, aim) told whenever the place it
  // would go changes, (null, null) when it is put down without going anywhere; the page shows that place.
  constructor(root, dropped, side = () => {}, aimed = () => {}) {
    Object.assign(this, { root, dropped, side, aimed, from: null, ghost: null, aim: null, last: null, done: false });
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
    const under = this.root().elementsFromPoint(x, y);
    const hit = under.map((element) => element.closest?.("[data-id]")).find((tile) => tile && tile !== this.ghost);
    if (!hit) {
      const page = under.find((element) => element.dataset?.page !== undefined);
      const panel = this.from.tile.closest(".panel");  // out of an open folder: onto the page it lies over
      if (page && (panel ? !this.within(x, y) : this.free(page, x, y))) return { page: Number(page.dataset.page) };
      return this.within(x, y) ? this.aim : { beside: null };  // between two tiles nothing changes; outside, it goes to the end
    }
    if (hit === this.from.tile) return this.aim;  // over the place it would take: it stays aimed there
    const box = hit.getBoundingClientRect();
    const across = (x - box.left) / box.width;
    const whole = (tile) => tile.classList.contains("is-folder") || tile.classList.contains("is-widget");
    const folder = whole(this.from.tile) || hit.classList.contains("is-widget") || hit.closest(".opened");  // nothing goes into a widget, neither a folder nor a widget into a folder
    if (!folder && across > MIDDLE[0] && across < MIDDLE[1]) return { into: hit.dataset.id, tile: hit };
    return { beside: hit.dataset.id, after: across >= 0.5, tile: hit };
  }

  // Whether the point lies below the tiles of a page, or beside the last of them: what the page has free.
  free(page, x, y) {
    const boxes = [...page.querySelectorAll(":scope > [data-id]")].filter((tile) => tile !== this.from.tile).map((tile) => tile.getBoundingClientRect());
    if (!boxes.length) return true;
    const bottom = Math.max(...boxes.map((box) => box.bottom));
    const lowest = boxes.filter((box) => box.bottom === bottom);
    return y > bottom || (y > Math.min(...lowest.map((box) => box.top)) && x > Math.max(...lowest.map((box) => box.right)));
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
    const was = this.aim;
    this.aim = this.aimAt(event.clientX, event.clientY);
    this.mark(this.aim);
    const key = (aim) => JSON.stringify(aim, (name, value) => (name === "tile" ? undefined : value));
    if (key(was) !== key(this.aim)) this.aimed(this.from, this.aim);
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
    const { from, aim, ghost } = this;
    const where = ghost?.querySelector(".tile-icon").getBoundingClientRect();  // where its picture was let go
    this.end(Boolean(ghost && aim));  // what makes room stays where it is till the page is drawn anew
    if (!ghost) return;
    this.done = true;  // the click that follows a drag opens nothing
    setTimeout(() => { this.done = false; });
    if (aim) this.dropped(from.id, "into" in aim ? { into: aim.into } : "page" in aim ? { page: aim.page } : { beside: aim.beside, after: Boolean(aim.after) }, where);
  }

  end(dropping = false) {
    if (!dropping && this.ghost) this.aimed(null, null);
    this.side(null);
    this.mark(null);
    this.ghost?.remove();
    this.root().querySelector(".menu")?.classList.remove("arranging");
    clearTimeout(this.from?.rested);
    this.from?.tile.classList.remove("lifted", "held");
    Object.assign(this, { from: null, ghost: null, aim: null });
  }
}
