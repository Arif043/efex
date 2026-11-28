// Files for the agent: chosen, dropped on the chat or pasted. They wait above the message
// field, already on the server, until the message is sent.
import { h, show } from "./dom.js";
import { previewed } from "./preview.js";
import { icon } from "./icons.js";
import { t } from "./texts.js";

function chip(item, remove) {
  const picture = item.file.type.startsWith("image/") ? h("img", { src: URL.createObjectURL(item.file), alt: "" }) : icon("documents");
  return previewed(h("span", { class: `file ${item.name ? "" : "loading"}`, tabindex: "0" }, picture, h("span", null, item.file.name),
    h("button", { type: "button", class: "quiet", "aria-label": `${t("Remove")}: ${item.file.name}`, onclick: remove }, icon("close"))), async () => item.file);
}

export class Attached {
  // api: the chat's server. chat: () => id of the chat the files belong to. problem: (text) => shows what went wrong.
  constructor(api, chat, problem) {
    this.api = api;
    this.chat = chat;
    this.problem = problem;
    this.items = [];  // { file, name }: name is what the server calls the file, empty while it uploads
    this.element = h("div", { class: "files" });
    this.picker = h("input", { type: "file", multiple: true, hidden: true,
      onchange: () => { this.add(this.picker.files); this.picker.value = ""; } });
  }

  button() {
    return h("button", { type: "button", class: "quiet round", "aria-label": t("Attach files"),
      onclick: () => this.picker.click() }, icon("attach"), this.picker);
  }

  paint() {
    show(this.element, this.items.map((item) => chip(item, () => this.remove(item))));
  }

  remove(item) {
    this.items = this.items.filter((other) => other !== item);
    this.paint();
  }

  async add(files) {
    const added = [...files].map((file) => ({ file, name: "" }));
    this.items.push(...added);
    this.paint();
    for (const item of added) {
      await this.api.attach(this.chat(), item.file).then(({ name }) => { item.name = name; })
        .catch((error) => { this.remove(item); this.problem(`${item.file.name}: ${error.message}`); });
    }
    this.paint();
  }

  // A new chat has a new folder on the server: what waits here is sent there again.
  moved() {
    const files = this.items.map((item) => item.file);
    this.items = [];
    return this.add(files);
  }

  pending() {
    return this.items.some((item) => !item.name);
  }

  // The names for the message that is being sent. The field is empty afterwards.
  take() {
    const names = this.items.map((item) => item.name).filter(Boolean);
    this.items = [];
    this.paint();
    return names;
  }

  // Files dropped anywhere on the chat.
  watchDrop(target) {
    target.addEventListener("dragover", (event) => event.preventDefault());
    target.addEventListener("drop", (event) => { event.preventDefault(); this.add(event.dataTransfer.files); });
  }

  // Pictures and files pasted into the message field.
  watchPaste(input) {
    input.addEventListener("paste", (event) => {
      if (event.clipboardData.files.length) { event.preventDefault(); this.add(event.clipboardData.files); }
    });
  }
}
