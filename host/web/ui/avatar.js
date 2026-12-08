// <ui-avatar name src>: whom something is with, as the round picture of a contact: the picture at "src", else the
// first letters of "name" (two at most, of its first and last word). The slot "badge" takes a small mark at its
// lower right, e.g. the logo of the platform a message came from; a ring of the ground it stands on sets it off
// (--ui-avatar-ring, the ground of a group). It is a picture beside the name, so a screen reader passes it by.
// Its size is --ui-avatar (40px).
import { LitElement, css, html } from "../kit/vendor/lit.js";
import { control } from "./tokens.js";

// The first letters of a name: "Anna Meyer" is AM, "anna" is A.
export const initials = (name = "") => {
  const words = name.trim().split(/\s+/u).filter((word) => /\p{L}|\p{N}/u.test(word));
  const first = (word) => [...word.replace(/^[^\p{L}\p{N}]+/u, "")][0] || "";
  return (words.length > 1 ? first(words[0]) + first(words.at(-1)) : first(words[0] || "")).toUpperCase() || "?";
};

export class UiAvatar extends LitElement {
  static properties = { name: {}, src: {}, broken: { state: true } };
  static styles = [control, css`
    :host { position: relative; display: inline-grid; flex-shrink: 0; width: var(--ui-avatar, 40px); height: var(--ui-avatar, 40px); }
    .face { display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; overflow: hidden;
      background: linear-gradient(light-dark(#a5abb6, #6c6f76), light-dark(#858a94, #4d5056)); color: #fff;
      font-weight: 600; font-size: calc(var(--ui-avatar, 40px) * 0.4); letter-spacing: 0.02em; user-select: none; -webkit-user-select: none; }
    img { width: 100%; height: 100%; object-fit: cover; }
    ::slotted([slot="badge"]) { position: absolute; right: -3px; bottom: -3px; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center;
      background: #fff; box-shadow: 0 0 0 2px var(--ui-avatar-ring, var(--ui-group)); }`];

  willUpdate(changed) {
    if (changed.has("src")) this.broken = false;  // a new picture is tried anew
  }

  render() {
    const face = this.src && !this.broken ? html`<img src=${this.src} alt="" draggable="false" @error=${() => { this.broken = true; }}>` : initials(this.name);
    return html`<span class="face" aria-hidden="true">${face}</span><slot name="badge"></slot>`;
  }
}

if (!customElements.get("ui-avatar")) customElements.define("ui-avatar", UiAvatar);
