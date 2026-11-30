// The part of the settings that says when the workspace's agent may call: at all, and not in the quiet hours.
// `page` is the settings page; what is set is kept by the workspace, for every device.
import { html } from "../kit/vendor/lit.js";
import { t } from "./texts.js";

// Both times, or none: half a window is not kept.
function quiet(page, event) {
  const [from, to] = [...event.currentTarget.closest("ui-group").querySelectorAll("ui-input")].map((field) => field.value);
  if (!from && !to) return page.act("calls", [], { "no-quiet": true });
  return from && to ? page.act("calls", [], { "quiet-from": from, "quiet-to": to }) : null;
}

export function calling(page) {
  const { hours } = page.desk;
  const time = (name, value) => html`<ui-row label=${t(name)}><ui-input type="time" label=${t(name)} .value=${value || ""} ?disabled=${!hours.on}
    @change=${(event) => quiet(page, event)}></ui-input></ui-row>`;
  return html`<ui-group heading=${t("Calls")} foot=${t("The agent calls for what cannot wait. Outside these times, and switched off, what it says goes to the inbox.")}>
    <ui-row label=${t("The agent may call")} detail=${t("The workspace rings like a phone.")}><ui-switch label=${t("The agent may call")} ?checked=${hours.on}
      @change=${(event) => page.act("calls", [], { ring: event.target.checked ? "on" : "off" })}></ui-switch></ui-row>
    ${time("Quiet from", hours.quiet.from)}${time("Quiet until", hours.quiet.to)}</ui-group>`;
}
