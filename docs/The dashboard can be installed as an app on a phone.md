# The dashboard can be installed as an app on a phone

> The dashboard is a web app that can be added to a phone's or computer's home screen, but it keeps nothing on the device and works only while the host runs and can be reached.

Part of: [[The dashboard]]

The user opens the workspace on a phone as often as on a desktop, so the dashboard is a web app with a
manifest (`web/static/app.webmanifest`, shown standalone, named "efex").

How to install it:

- **Chrome or Edge:** the install button in the address bar.
- **iPhone or iPad:** Safari, Share, "Add to Home Screen".

The limits:

- A browser offers this only on the computer itself (`localhost`) or over HTTPS. To reach the host from a
  phone takes HTTPS or a VPN: over plain http://<address in the LAN> the dashboard opens, but a phone neither
  installs it nor rings through Web Push there.
- The app works only while the host runs and can be reached: nothing is kept on the device.
- Its service worker (`web/static/sw.js`) does one thing: it turns a push of a call into a notification, also
  while no page of the workspace is open. It keeps nothing and serves no page; without it the workspace works
  as before.
- On iPhone and iPad a call rings with the dashboard closed only when it was added to the home screen
  (iOS 16.4 or later) and switched on there.

## See also

- [[A call rings on a closed phone through Web Push]] — what the installed app adds for calls
- [[Where a host stands decides what must be in front of it]] — how a phone reaches the host over HTTPS or a VPN
- [[The service keeps the host running]] — the host the app depends on
- [[The dashboard has two views and a dock]] — what the installed app shows

Source: README.md, "The service" ("As an app on a phone"), "Calls on a closed phone"; PRODUCT.md, "Users"; web/static/app.webmanifest; web/static/sw.js
