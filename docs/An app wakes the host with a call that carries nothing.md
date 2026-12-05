# An app wakes the host with a call that carries nothing

> When a command raised something, the app calls the address it was handed in `onMounted`; the call only says "look", and the host then fetches what is new.

Part of: [[The host]]

`lifecycle.onMounted` hands every app, with or without a subscriber, an address on this computer as `{url}`: `<app>/api/events/wake`. The app keeps it and calls it (a `POST`) whenever one of its commands raised something.

- The call carries no data. The events stay with the app until the host fetches them ([[Apps keep their events and the host fetches them after a cursor]]).
- The app adds no key of its own: the address the host hands over already carries a key of this start in its query (`?key=…`). A call with a wrong key is refused, so nobody outside can make the host fetch events.
- An app alone calls nobody. Without a host it has no address, and nothing is lost.

## What a wake sets off

On a wake the host looks at the app:

1. it fetches and delivers the app's new events,
2. it takes what the app wrote into its log file ([[The host notes what nobody else sees in the record]]),
3. it tells open pages that the app changed ([[Pages hear of changes over one stream]]),
4. it asks `lifecycle.onTick` whether the app wants a run done ([[An app orders runs for its own agents through onTick]]).

The same look follows every answered webhook call, so nothing waits for the minute ([[Webhooks are served without a sign-in and checked by the app]]).

## See also

- [[The lifecycle tells an app when it comes into a host and when it leaves]] — where `{url}` is handed over

Source: host/README.md, "Events" and "Pages hear of changes"; host/run.py, host/host.py (`wake`), host/asgi.py
