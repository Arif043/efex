# A call rings on a closed phone through Web Push

> A device switched on under "Ring this device" gets a Web Push every 10 seconds while a call rings, even with the dashboard closed, with no server or account of one's own.

Part of: [[Automations and the inbox]]

A call rings in every open page of the dashboard. A device also rings while the dashboard is closed or the phone
sleeps, once it is switched on there: Settings, Calls, "Ring this device". Its browser subscribes to pushes (Web
Push). While a call rings the host sends it one every 10 seconds, and one more if nobody took it. A touch on the
notification opens the dashboard, where the call is taken. `pushes` lists the devices that ring this way.

## No server of one's own

No own server and no account with Google or Apple are needed. The browser names the address of its push service
(Google for Chrome and Android, Apple for Safari, Mozilla, Microsoft), and the host posts to it:

- sealed so that only that browser reads it (RFC 8291),
- signed with a key of the workspace (RFC 8292), whose private half lies in the vault; so pushes need
  `requirements.txt`, as the vault does.

The host posts only to push services of browsers, never to another address.

## Limits

- The phone needs to reach the host only when the call is taken: HTTPS or a VPN, as for the dashboard on a phone.
  Switching it on needs HTTPS too: over plain http://<address in the LAN> a browser offers no pushes.
- iPhone and iPad: only for the dashboard added to the home screen (iOS 16.4 or later), switched on there.
- It is a notification, not a phone call: it sounds and vibrates with the device's own tone and does not ring
  through "Do not disturb" unless the browser is allowed to.
- What did not arrive is in the record (`log`). A device whose browser gave up its subscription is taken out.

## See also

- [[A call rings the dashboard like a phone]] — the call itself
- [[The dashboard can be installed as an app on a phone]] — the home-screen app the iPhone needs
- [[The vault keeps keys sealed and shows no value]] — where the signing key lies
- [[The host notes what nobody else sees in the record]] — where failed pushes show

Source: README.md, "Calls on a closed phone" and "Commands"; references/calls.md
