// Whether this device rings when the agent calls, also with the workspace closed: the browser subscribes to
// pushes with the workspace's key, and the workspace keeps the subscription (push-add). The service worker
// (sw.js) turns a push into a notification. It cannot ask what language was chosen for this browser, so its
// address says it: another language is another worker, which takes the place of the old one.
import { language } from "../kit/language.js";

const WORKER = `sw.js?language=${language}`;

// What this browser allows. An iPhone or iPad gets pushes only for a workspace added to the home screen.
function allowed() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (apple && !navigator.standalone) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in globalThis) || !globalThis.isSecureContext) return "unsupported";
  return Notification.permission === "denied" ? "blocked" : "";
}

const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

function named() {
  const agent = navigator.userAgent;
  return ["iPhone", "iPad", "Android", "Macintosh", "Windows", "Linux"].find((name) => agent.includes(name))?.replace("Macintosh", "Mac") || "Browser";
}

// The service worker of the workspace, registered once per page load so that a new version is taken up.
export function worker(base) {
  if (!("serviceWorker" in navigator) || !globalThis.isSecureContext) return Promise.resolve(null);
  return navigator.serviceWorker.register(`${base}${WORKER}`, { scope: base }).catch(() => null);
}

// The state of this device for the settings, and switching it. changed: called when the state changed.
// run: a command of the workspace. base: where it is served.
export class DevicePush {
  constructor(run, base, changed) {
    Object.assign(this, { run, base, changed, state: "busy" });
    this.look();
  }

  set(state) {
    this.state = state;
    this.changed();
  }

  async subscription() {
    const registration = await worker(this.base);
    return registration && registration.pushManager.getSubscription();
  }

  // A device that rings tells the workspace again: its subscription may have changed since.
  async look() {
    const problem = allowed();
    if (problem) return this.set(problem);
    const held = await this.subscription().catch(() => null);
    if (held) await this.kept(held).catch(() => {});
    this.set(held ? "on" : "off");
  }

  kept(subscription) {
    const { endpoint, keys } = subscription.toJSON();
    return this.run("push-add", [], { endpoint, p256dh: keys.p256dh, auth: keys.auth, device: named() });
  }

  async on(key) {
    if ((await Notification.requestPermission()) !== "granted") return this.set("blocked");
    const registration = await worker(this.base);
    await navigator.serviceWorker.ready;
    const made = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    await this.kept(made);
    this.set("on");
  }

  async off() {
    const held = await this.subscription();
    if (held) await this.run("push-remove", [], { endpoint: held.endpoint }).finally(() => held.unsubscribe());
    this.set("off");
  }

  // Resolves when done; what went wrong is thrown, and the state is looked at again.
  async switch(wanted, key) {
    this.set("busy");
    try {
      await (wanted ? this.on(key) : this.off());
    } catch (problem) {
      await this.look();
      throw problem;
    }
  }
}
