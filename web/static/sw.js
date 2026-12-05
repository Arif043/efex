// The service worker of the workspace. It does one thing: a push of a call (lib/push_commands.py) becomes a
// notification, also while no page of the workspace is open; a touch on it opens the workspace, where the call
// rings. It keeps nothing and serves no page: without it the workspace works as before.
const GERMAN = (self.navigator.language || "en").toLowerCase().startsWith("de");
const WORDS = GERMAN ? { ringing: "Der Agent ruft an", missed: "Verpasster Anruf" } : { ringing: "The agent is calling", missed: "Missed call" };
const RING = [400, 150, 400, 150, 400];

function shown(message) {
  const ringing = message.kind === "ringing";
  return self.registration.showNotification(WORDS[message.kind] || message.title || "aios", {
    body: message.reason || "", tag: `call-${message.call}`, renotify: true, requireInteraction: ringing,
    vibrate: ringing ? RING : [], icon: "img/app-192.png", badge: "img/mark-32.png", data: { call: message.call } });
}

self.addEventListener("push", (event) => {
  const message = event.data ? event.data.json() : {};
  event.waitUntil(shown(message));
});

// A window of the workspace that is open comes forward; otherwise one opens.
async function opened() {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const scope = new URL(self.registration.scope).pathname;
  const own = windows.find((client) => new URL(client.url).pathname.startsWith(scope));
  return own ? own.focus() : self.clients.openWindow(self.registration.scope);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(opened());
});

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
