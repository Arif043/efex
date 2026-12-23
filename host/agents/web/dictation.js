// What someone dictates, written down while they speak. The sound comes in pieces of a tenth of a second
// (sound.js) and is cut into passages at the pauses. The passage that is being spoken is asked again every
// second, so its words stand there early and are set right as more of the sentence is heard; a passage that
// is over is asked once more as a whole, and what comes back stays. Silence is never asked: speech
// recognition invents words for it.
//
//   const dictation = new Dictation({ hear: async (samples) => text, shown: (text) => …, broke: (error) => … });
//   dictation.heard(piece) …          each piece of the microphone
//   const text = await dictation.end();
const LOUD = 0.015;   // how loud a voice is, of 1; below it is the room
const VOICED = 2;     // this many loud pieces make a passage: a click or a cough is none
const LEAD = 3;       // pieces kept before the first word, so its beginning is not cut
const PAUSE = 7;      // this many quiet pieces after words end the passage
const STEP = 10;      // this many new pieces, and the passage is asked again
const LONG = 250;     // from here a passage ends at the next breath,
const LONGEST = 290;  // and here in any case: whisper hears half a minute at once

const loudness = (piece) => Math.sqrt(piece.reduce((sum, sample) => sum + sample * sample, 0) / (piece.length || 1));

function joined(pieces) {
  const whole = new Float32Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  pieces.reduce((at, piece) => (whole.set(piece, at), at + piece.length), 0);
  return whole;
}

export class Dictation {
  // hear: samples -> the words in them. shown: called with all that was understood so far, whenever it changed.
  // broke: called when hearing failed; nothing is asked after that.
  constructor({ hear, shown, broke = () => {} }) {
    Object.assign(this, { hear, shown, broke, done: [], draft: "", drafted: null, waiting: [], busy: null, failed: null });
    this.fresh();
  }

  fresh() {
    Object.assign(this, { pieces: [], voiced: 0, quiet: 0, asked: 0 });
  }

  get spoken() {
    return this.voiced >= VOICED;
  }

  get text() {
    return [...this.done, this.draft].filter(Boolean).join(" ");
  }

  heard(piece) {
    const loud = loudness(piece) >= LOUD;
    this.pieces.push(piece);
    [this.voiced, this.quiet] = loud ? [this.voiced + 1, 0] : [this.voiced, this.quiet + 1];
    if (!this.spoken && this.quiet > LEAD) return this.fresh();  // the room, or one noise in it
    if (!this.spoken) return null;
    const long = this.pieces.length;
    if (this.quiet >= PAUSE || (long >= LONG && this.quiet >= 2) || long >= LONGEST) this.close();
    return this.pump();
  }

  // The passage is over.
  close() {
    if (this.spoken) this.waiting.push(this.pieces);
    this.fresh();
  }

  // Asks for the next thing, one at a time: a passage that is over first, else the one being spoken.
  pump() {
    if (this.busy || this.failed) return;
    const over = this.waiting.shift();
    const pieces = over || (this.spoken && this.pieces.length - this.asked >= STEP ? this.pieces : null);
    if (!pieces) return;
    if (!over) this.asked = pieces.length;
    const taken = (text) => {
      if (over) {
        if (text) this.done.push(text);
        if (this.drafted === over) this.draft = "";
      } else if (pieces === this.pieces || this.waiting[0] === pieces) {  // still the passage after what stays
        [this.draft, this.drafted] = [text, pieces];
      }
      this.shown(this.text);
    };
    this.busy = this.hear(joined(pieces)).then(taken).catch((error) => { this.failed = error; this.broke(error); }).then(() => { this.busy = null; this.pump(); });
  }

  // Nothing more comes. Resolves to all that was said, once the last passage is written down.
  async end() {
    this.close();
    this.pump();
    while (this.busy) await this.busy;
    if (this.failed) throw this.failed;
    return this.text;
  }
}
