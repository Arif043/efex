// Runs beside the page, where the sound is: collects what the microphone hears and hands it over in pieces
// of a tenth of a second, as a voice in real time wants them.
const PIECE = 1600;  // samples: 100 ms at 16 kHz

class Pieces extends AudioWorkletProcessor {
  constructor() {
    super();
    Object.assign(this, { kept: new Float32Array(PIECE), filled: 0 });
  }

  process(inputs) {
    for (const sample of inputs[0][0] || []) {
      this.kept[this.filled++] = sample;
      if (this.filled < PIECE) continue;
      this.port.postMessage(this.kept.slice());
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor("pieces", Pieces);
