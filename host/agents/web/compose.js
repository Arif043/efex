// The bottom of the chat: the files that wait, the message field with its buttons, and the line under it.
import { html, nothing } from "./vendor/lit.js";
import { addFiles, removeFile } from "./attach.js";
import { icon } from "./icons.js";
import { looks } from "./preview.js";
import { t } from "./texts.js";
import { canRecord, toggle } from "./voice.js";
import { looseLayer, refresh } from "../ui/links.js";

const VOICE = { idle: "Record a voice memo", recording: "Stop recording", working: "Turning speech into text" };

function file(item, chat) {
  const { show, hide } = looks(chat, async () => item.file);
  return html`<span class="file ${item.name ? "" : "loading"}" tabindex="0" @pointerenter=${show} @focus=${show} @pointerleave=${hide} @blur=${hide}>
    ${item.url ? html`<img src=${item.url} alt="">` : icon("documents")}<span>${item.file.name}</span>
    <button type="button" class="quiet" aria-label=${`${t("Remove")}: ${item.file.name}`} @click=${() => removeFile(chat, item)}>${icon("close")}</button></span>`;
}

function microphone(chat) {
  if (!canRecord()) return nothing;
  const label = t(VOICE[chat.recording]);
  return html`<button type="button" class="quiet round mic ${chat.recording}" aria-label=${label} title=${label}
    ?disabled=${chat.recording === "working"} @click=${() => toggle(chat)}>${icon(chat.recording === "recording" ? "stop" : "mic")}</button>`;
}

// The line under the field: something that went wrong, what the page shows now, or how to send.
function line(chat) {
  if (chat.notice) return html`<small class="late" role="alert">${chat.notice}</small>`;
  const about = chat.context?.();
  return about ? html`<input type="checkbox" .checked=${chat.withContext} @change=${(event) => { chat.withContext = event.target.checked; }}>${about.label}`
    : html`<small>${t("Enter sends, Shift+Enter starts a new line")}</small>`;
}

export function composer(chat) {
  const picked = (event) => { addFiles(chat, event.target.files); event.target.value = ""; };
  const pasted = (event) => { if (event.clipboardData.files.length) { event.preventDefault(); addFiles(chat, event.clipboardData.files); } };
  const typed = (event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); chat.send(); } };
  const submitted = (event) => { event.preventDefault(); chat.busy ? chat.api.stop(chat.state.id) : chat.send(); };
  return html`<form @submit=${submitted}>
    <div class="files">${chat.files.map((item) => file(item, chat))}</div>
    <div class="compose">
      <button type="button" class="quiet round" aria-label=${t("Attach files")} @click=${() => chat.renderRoot.querySelector("#picker").click()}>${icon("attach")}</button>
      <input id="picker" type="file" multiple hidden @change=${picked}>
      <span class="ui-linked">${looseLayer()}<textarea rows="1" placeholder=${chat.placeholder || t("Message to the agent")} aria-label=${t("Message")} @keydown=${typed} @paste=${pasted}
        @input=${(event) => refresh(event.target)} @scroll=${(event) => refresh(event.target)}></textarea></span>
      ${microphone(chat)}
      <button class="primary round" aria-label=${t(chat.busy ? "Stop" : "Send")}>${icon(chat.busy ? "stop" : "send")}</button>
    </div>
    <label class="check chip">${line(chat)}</label>
  </form>`;
}
