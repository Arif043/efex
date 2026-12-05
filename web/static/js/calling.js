// The part of the settings that says when the workspace's agent may call: at all, and not in the quiet hours,
// and whether this device rings with the workspace closed. `page` is the settings page; what is set is kept by
// the workspace, for every device, except the last, which is this device's own (pushing.js).
import { html } from "../kit/vendor/lit.js";
import { DevicePush } from "./pushing.js";
import { t } from "./texts.js";

// What the row of this device says in each state.
const DEVICE = { on: "Rings with a notification also when the workspace is closed or the device sleeps.",
  off: "Rings only while the workspace is open.", busy: "One moment …", blocked: "Notifications are blocked for this page. Allow them in the browser's settings.",
  install: "On an iPhone or iPad: add the workspace to the home screen first (Share, “Add to Home Screen”), then switch it on there.",
  unsupported: "This browser cannot get pushes here. Over HTTPS, or on this computer, it can." };

function device(page, hours) {
  const push = page.devicePush ||= new DevicePush(page.run, page.host.base, () => page.requestUpdate());
  const key = page.desk.push?.key || "";
  const toggled = (event) => push.switch(event.target.checked, key).catch((problem) => { page.problem = problem.message; });
  const usable = key && hours.on && ["on", "off"].includes(push.state);
  return html`<ui-row label=${t("Ring this device")} detail=${t(DEVICE[push.state])}><ui-switch label=${t("Ring this device")}
    ?checked=${push.state === "on"} ?disabled=${!usable} @change=${toggled}></ui-switch></ui-row>`;
}

// Both times, or none: half a window is not kept.
function quiet(page, event) {
  const [from, to] = [...event.currentTarget.closest("ui-group").querySelectorAll("ui-time")].map((field) => field.value);
  if (!from && !to) return page.act("calls", [], { "no-quiet": true });
  return from && to ? page.act("calls", [], { "quiet-from": from, "quiet-to": to }) : null;
}

export function calling(page) {
  const { hours } = page.desk;
  const time = (name, value) => html`<ui-row label=${t(name)}><ui-time optional label=${t(name)} .value=${value || ""} ?disabled=${!hours.on}
    @change=${(event) => quiet(page, event)}></ui-time></ui-row>`;
  return html`<ui-group heading=${t("Calls")} foot=${t("The agent calls for what cannot wait. Outside these times, and switched off, what it says goes to the inbox.")}>
    <ui-row label=${t("The agent may call")} detail=${t("The workspace rings like a phone.")}><ui-switch label=${t("The agent may call")} ?checked=${hours.on}
      @change=${(event) => page.act("calls", [], { ring: event.target.checked ? "on" : "off" })}></ui-switch></ui-row>
    ${time("Quiet from", hours.quiet.from)}${time("Quiet until", hours.quiet.to)}${device(page, hours)}</ui-group>`;
}
