// What every page of the workspace starts from. A page is an element of its own: it holds what only it
// needs to know, takes what the workspace knows as properties, and gets the one thing it may do to the
// workspace handed in, `run`: a command of the workspace's command line, which fails with the command's words.
import { LitElement, html, nothing } from "../kit/vendor/lit.js";

// Tells whoever holds the element that something happened in it, with what it is about.
export const say = (element, name, detail) => element.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));

export class Page extends LitElement {
  static properties = { host: { attribute: false }, run: { attribute: false }, problem: { state: true } };

  constructor() {
    super();
    this.problem = "";
  }

  // Runs a command of the workspace. Resolves to true if it ran; what went wrong is kept to be shown.
  async act(command, positional = [], options = {}, stdin = undefined) {
    this.problem = "";
    return this.run(command, positional, options, stdin).then(() => true, (error) => { this.problem = error.message; return false; });
  }

  // What went wrong last, as the page shows it.
  get note() {
    return this.problem ? html`<ui-note kind="bad">${this.problem}</ui-note>` : nothing;
  }
}
