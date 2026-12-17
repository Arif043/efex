# Pages hear of changes over one stream

> No page asks in a rhythm: every page listens on one stream of the host, which only says where something changed, and then fetches what it shows of that place.

Part of: [[The host]]

A page opens one stream for the whole host, `GET /changes`. It is made of server-sent events and needs a session. On it the host says where something changed:

    data: {"place": "apps/shop"}

`""` is the app at the root. What the stream carries is only where to look, never the data itself: the page fetches what it shows of that app. In a page this is `host.server.watch(base, changed)`, which for the browser is `watch` of `kit/changes.js` ([[A page asks the server it is handed]]).

## When the host says so

- when an app wakes it ([[An app wakes the host with a call that carries nothing]]); the wake address is given to every app, with or without a subscriber,
- after every page command and every answer of an agent,
- when `POST <app>/api/changed` is called, for something that changed outside the host: an app's own command line run by hand or by an agent, with the key,
- every minute for every app, for what nothing raises, like a day that has come.

## Details of the stream

- Now and then (every 25 seconds without news) the host sends a line anyway, so a proxy keeps the stream and a lost reader is noticed.
- A slow reader may have up to 100 places waiting; beyond that the news is dropped, since the page looks again anyway.

`POST <app>/api/changed` also makes a host that was given a function ask it again which apps it serves ([[A running host follows the apps the root names]]).

## See also

- [[Apps keep their events and the host fetches them after a cursor]] — the other thing a look at an app does
- [[The host adds the chat and run addresses to every app]] — the other addresses every app gets

Source: host/README.md, "Pages hear of changes, they do not ask" and introduction; host/changes.py
