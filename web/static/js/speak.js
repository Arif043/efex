// The agent's voice in a call: the browser reads its words aloud, in the language of the page. A browser
// without a voice stays silent; the words stand on the screen either way.

// What is said of a text written in Markdown: the words, without the signs that only format them.
export function plain(text) {
  return text.replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/^\s*(#{1,6}|[-*+]|>|\d+\.)\s+/gm, "").replace(/[*_~`=]{1,3}/g, "").replace(/\s*\n+\s*/g, ". ").replace(/([.!?:])\. /g, "$1 ").trim();
}

export class Voice {
  // speech: the browser's speechSynthesis, or nothing where it has none. language: e.g. "de-DE".
  constructor(speech = globalThis.speechSynthesis, language = globalThis.navigator?.language || "en") {
    Object.assign(this, { speech, language });
  }

  // Says the text. Resolves when it was said, or at once where nothing can speak.
  say(text) {
    const words = plain(text);
    if (!this.speech || !words) return Promise.resolve();
    return new Promise((done) => {
      const said = Object.assign(new SpeechSynthesisUtterance(words), { lang: this.language, onend: done, onerror: done });
      this.speech.cancel();  // what was still being said gives way
      this.speech.speak(said);
    });
  }

  stop() {
    this.speech?.cancel();
  }
}
