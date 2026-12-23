// The part of the settings that says which efex this is and looks for a newer one. GitHub is asked only when the
// button is pressed, and nothing is installed: a newer efex comes in on the computer it runs on. `page` is the
// settings page; it holds `about`, which efex this is, and `updates`: null before anybody asked, "busy", what was
// found, or { problem }.
import { html, nothing } from "../kit/vendor/lit.js";
import { t } from "./texts.js";

const README = "https://github.com/Arif043/efex#quick-start";
const link = (href, words) => html`<a style="color: var(--accent)" href=${href} target="_blank" rel="noopener noreferrer">${t(words)}</a>`;

// What the search came to, in a sentence.
export function outcome(updates) {
  if (!updates) return "";
  if (updates === "busy") return t("Looking for updates …");
  if (updates.problem) return updates.problem;
  if (updates.newer) return t("efex {version} is out.").replace("{version}", updates.latest);
  return t(updates.latest ? "You have the newest version." : "No release is out yet.");
}

async function search(page) {
  page.updates = "busy";
  page.updates = await page.api.get("updates").catch((error) => ({ problem: t(error.message.replace(/^Error: /, "")) }));
}

export function about(page) {
  const { updates } = page;
  const foot = updates?.newer
    ? html`${t("An update is installed on the computer efex runs on. Copy the folder of the workspace first.")} ${link(README, "How to update")}`
    : t("efex asks GitHub only when you press the button.");
  return html`<ui-group heading=${t("About efex")}>
    <ui-row label=${t("Version")}><span>${page.about?.version || "–"}</span></ui-row>
    <ui-row label=${t("Updates")} detail=${outcome(updates) || nothing} aria-live="polite">
      ${updates?.newer ? link(updates.page, "What is new") : nothing}
      <ui-button ?disabled=${updates === "busy"} @click=${() => search(page)}>${t("Check for updates")}</ui-button></ui-row>
    <p slot="foot" class="foot">${foot}</p></ui-group>`;
}
