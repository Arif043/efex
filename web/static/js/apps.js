// The apps of the workspace on the page: each is the module of its own skill, mounted once into a
// shadow root, so its design and that of the workspace never meet. An app keeps its state while
// another one is shown.
export class Slots {
  // host: what the workspace itself was given. Every app gets the same, one level down.
  constructor(host) {
    this.host = host;
    this.mounted = new Map();  // name -> { element, changed }
  }

  hostFor(app, entry) {
    const below = `${app.name}/`;
    const { host } = this;
    return { base: `${host.base}${app.base}`, user: host.user, server: host.server, path: () => host.path().slice(below.length),
      link: (to) => host.link(below + to), go: (to, how) => host.go(below + to, how), back: (to = "") => host.back(below + to),
      onPath: (changed) => { entry.changed = changed; } };
  }

  async mount(app) {
    const element = Object.assign(document.createElement("div"), { className: "slot" });
    const entry = { element, changed: () => {} };
    this.mounted.set(app.name, entry);
    if (app.module) {
      const module = await import(`${this.host.base}${app.base}${app.module}`);
      module.mount(element.attachShadow({ mode: "open" }), this.hostFor(app, entry));
    }
    return entry;
  }

  // Takes the app's page down, with all it showed. Shown again, it is mounted anew.
  drop(name) {
    this.mounted.get(name)?.element.remove();
    this.mounted.delete(name);
  }

  // Shows the app in the stage and hides the others. The app hears that its path changed.
  async show(stage, app) {
    const known = this.mounted.get(app.name);
    const entry = known || await this.mount(app);
    if (!entry.element.isConnected) stage.append(entry.element);
    for (const other of this.mounted.values()) other.element.hidden = other !== entry;
    if (known) entry.changed();
  }
}
