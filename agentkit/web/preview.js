// A look at a file without opening it: pictures, PDFs and texts are shown, anything else only says
// what it is. The chat shows it above a name while the pointer or the keyboard focus rests there.
import { html } from "./vendor/lit.js";
import { t } from "./texts.js";

const TEXT_SHOWN = 1500;

// The file as a template. pages: a PDF to read through, with the viewer's own bar.
export async function content(blob, pages = false) {
  if (blob.type.startsWith("image/")) return html`<img src=${URL.createObjectURL(blob)} alt="">`;
  if (blob.type === "application/pdf") return html`<iframe src=${`${URL.createObjectURL(blob)}#navpanes=0${pages ? "" : "&toolbar=0"}`} title=${t("Preview")}></iframe>`;
  if (blob.type.startsWith("text/")) return html`<pre>${(await blob.text()).slice(0, TEXT_SHOWN)}</pre>`;
  return html`<small>${t("No preview for this kind of file.")}</small>`;
}

// Where the look stands: above the name if there is room, else below it.
function placed(anchor) {
  const rect = anchor.getBoundingClientRect();
  const above = rect.top > innerHeight / 2;
  return `left: ${Math.max(8, Math.min(rect.left, innerWidth - 376))}px; ${above ? `bottom: ${innerHeight - rect.top + 8}px` : `top: ${rect.bottom + 8}px`}`;
}

// The handlers of an element that shows a file while the pointer or the focus rests on it.
// chat: the element that keeps `look`. load: () => Promise<Blob>, asked once per look.
export function looks(chat, load) {
  const show = async (event) => {
    const mine = { style: placed(event.currentTarget), body: html`<small>${t("Loading")}</small>` };
    chat.look = mine;
    const body = await load().then(content, () => html`<small>${t("This file is no longer there.")}</small>`);
    if (chat.look === mine) chat.look = { ...mine, body };
  };
  const hide = () => { chat.look = null; };
  return { show, hide };
}
