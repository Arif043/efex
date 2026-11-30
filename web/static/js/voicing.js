// The part of the settings that says whose voice the agent has in a call: a provider's model that hears and speaks
// at once, with a key that is an entry of the vault, or none: then the browser reads aloud. `page` is the settings
// page; what is chosen is kept by the workspace, for every device.
import { html } from "../kit/vendor/lit.js";
import { VAULT } from "./home.js";
import { entered } from "./lead.js";
import { t } from "./texts.js";

const PROVIDERS = { gemini: "Google Gemini Live" };

// A provider needs a key: the one chosen before, else the first entry. No provider takes the voice away.
function chosen(page, provider, key) {
  const { voicing } = page.desk;
  if (!provider) return page.act("voice", [], { off: true });
  return page.act("voice", [], { provider, key: key || voicing.key || voicing.entries[0] });
}

export function voicing(page) {
  const { providers, provider, key, entries } = page.desk.voicing;
  const none = entries.length === 0;
  const vault = html`<a role="link" tabindex="0" @click=${() => page.host.go(VAULT.name)} @keydown=${entered}>${t("Vault")}</a>`;
  const foot = html`${t(none ? "A provider needs a key. Put it into the vault first:" : "With a provider the agent hears and speaks at once, and you can cut in. Its key is an entry of the vault:")} ${vault}`;
  return html`<ui-group heading=${t("Voice in calls")}>
    <ui-row label=${t("Provider")}><ui-select label=${t("Provider")} .value=${provider} ?disabled=${none}
      .options=${[["", t("None, the browser reads aloud")], ...providers.map((name) => [name, PROVIDERS[name] || name])]}
      @change=${(event) => chosen(page, event.target.value, "")}></ui-select></ui-row>
    <ui-row label=${t("Key")} detail=${t("An entry of the vault")}><ui-select label=${t("Key")} .value=${key} ?disabled=${!provider}
      .options=${entries.map((name) => [name, name])} @change=${(event) => chosen(page, provider, event.target.value)}></ui-select></ui-row>
    <p slot="foot" class="foot">${foot}</p></ui-group>`;
}
