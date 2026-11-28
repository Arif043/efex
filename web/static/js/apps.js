// The apps of the workspace on the page: each is the module of its own skill, mounted once into a
// shadow root, so its design and that of the workspace never meet. An app keeps its state while
// another one is shown.
import { h, t } from "./dom.js";
import { host } from "./host.js";

const mounted = new Map();  // name -> { element, changed }

// What the app is given: the same as the workspace got, one level down.
function hostFor(app, entry) {
  const below = `${app.name}/`;
  return { base: `${host.base}${app.base}`, token: host.token,
    path: () => host.path().slice(below.length), link: (to) => host.link(below + to), go: (to) => host.go(below + to),
    onPath: (changed) => { entry.changed = changed; } };
}

async function mountApp(app) {
  const entry = { element: h("div", { class: "slot" }), changed: () => {} };
  mounted.set(app.name, entry);
  if (!app.module) {
    entry.element.append(h("p", { class: "hint" }, t("This app has no pages.")));
    return entry;
  }
  const shadow = entry.element.attachShadow({ mode: "open" });
  const module = await import(`${host.base}${app.base}${app.module}`);
  module.mount(shadow, hostFor(app, entry));
  return entry;
}

// Shows the app in the stage and hides the others. The app hears that its path changed.
export async function showApp(stage, app) {
  const known = mounted.get(app.name);
  const entry = known || await mountApp(app);
  if (!entry.element.isConnected) stage.append(entry.element);
  for (const other of mounted.values()) other.element.hidden = other !== entry;
  if (known) entry.changed();
}

export function hideApps() {
  for (const entry of mounted.values()) entry.element.hidden = true;
}
