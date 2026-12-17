# A page asks the server it is handed

> A page reaches its server only through `host.server`: how it asks, where it hears of changes and who is signed in come in one object, so another server, e.g. one of a demo, can take the host's place without a page changing.

Part of: [[The host]]

`host.server` has four members, the same as `browser` of `kit/server.js`, which is the host's:

| Member | The browser's |
|---|---|
| `fetch(url, init)` | the browser's `fetch`; an ended session leads to the sign-in page |
| `watch(base, changed)` | the one stream of the host ([[Pages hear of changes over one stream]]) |
| `account()` | who is signed in, from `/auth/me` |
| `signOut()` | ends the session |

The workspace's own page (`standalone.js`) hands `browser` to the dashboard, and the dashboard hands the same object to every app it mounts ([[The frontend of an app is a module that is mounted]]). The clients of a page take it in their constructor, with the browser's as default: `new Api(base, host.server)`, `new ChatApi(base, server)`. Elements that draw for a page, like the chat or a widget, take it as the property `server`.

A page that was handed no server, e.g. an older one around an app, takes `browser`: `mount` of the dashboard and of the context app fill it in.

## Why

A page that reaches for `fetch`, `/changes` or `/auth` itself can only ever talk to a host. Handed its server, the same page runs against one that answers from memory, for a demo or a test, and nothing it asks goes past it unseen. A test of the frontend checks that no page of the workspace or the kit calls the browser's `fetch`, opens `/changes` or takes `kit/session.js` itself (tests/js/server.test.mjs).

## See also

- [[A session lives in a cookie no script can read]] — what the browser's `account` reads
- [[The demo runs the dashboard against a server in memory]] — the other server there is

Source: host/agents/web/server.js; web/static/js/standalone.js, apps.js
