// The content of a file on the page: pictures, PDFs and texts are shown, anything else only says what
// it is. `previewed` shows it above a name while the pointer or the keyboard focus rests there;
// `inline` shows it in place, for good.
import { h, layer } from "./dom.js";
import { t } from "./texts.js";

const TEXT_SHOWN = 1500;

// pages: a PDF to read through, with the viewer's own bar, instead of a glance at its first page.
async function content(blob, pages = false) {
  if (blob.type.startsWith("image/")) return h("img", { src: URL.createObjectURL(blob), alt: "" });
  if (blob.type === "application/pdf") return h("iframe", { src: `${URL.createObjectURL(blob)}#navpanes=0${pages ? "" : "&toolbar=0"}`, title: t("Preview") });
  if (blob.type.startsWith("text/")) return h("pre", null, (await blob.text()).slice(0, TEXT_SHOWN));
  return h("small", null, t("No preview for this kind of file."));
}

function place(box, anchor) {
  const rect = anchor.getBoundingClientRect();
  const above = rect.top - box.offsetHeight - 8;
  box.style.top = `${above > 8 ? above : Math.min(rect.bottom + 8, innerHeight - box.offsetHeight - 8)}px`;
  box.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - box.offsetWidth - 8))}px`;
}

// load: () => Promise<Blob>, asked once, on the first look.
export function previewed(anchor, load) {
  let box = null;
  let loaded = null;
  const hide = () => { box?.remove(); box = null; document.removeEventListener("pointermove", gone); };
  const gone = () => { if (!anchor.isConnected) hide(); };  // the chat was drawn again under the pointer
  const show = async () => {
    if (box) return;
    const mine = box = h("div", { class: "preview", role: "tooltip" }, h("small", null, t("Loading")));
    layer(anchor).append(mine);
    document.addEventListener("pointermove", gone);
    place(mine, anchor);
    loaded ||= load().then(content, () => h("small", null, t("This file is no longer there.")));
    mine.replaceChildren((await loaded).cloneNode(true));
    if (box === mine) place(mine, anchor);
    mine.querySelector("img")?.addEventListener("load", () => place(mine, anchor));  // its size is known only now
  };
  for (const [name, action] of [["pointerenter", show], ["focus", show], ["pointerleave", hide], ["blur", hide]]) {
    anchor.addEventListener(name, action);
  }
  return anchor;
}

// The file shown where it stands. It is fetched when it comes into view, so a long list stays light.
// pages: see content().
export function inline(load, pages = false) {
  const box = h("div", { class: "shown" }, h("small", null, t("Loading")));
  const seen = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    box.replaceChildren(await load().then((blob) => content(blob, pages), () => h("small", null, t("This file is no longer there."))));
  }, { rootMargin: "300px" });
  seen.observe(box);
  return box;
}
