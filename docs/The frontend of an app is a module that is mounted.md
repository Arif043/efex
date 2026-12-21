# The frontend of an app is a module that is mounted

> An app's frontend is an ES module named by `frontend.module` that exports one function, `mount(target, host)`, so any page can take the app in.

Part of: [[The app contract]]

`frontend.module` in `app.json` names an ES module below `static`, the folder of the frontend that is served at the app's address. It exports one function:

```js
export async function mount(target, host) { … }
```

`target` is an element or a shadow root the app draws in ([[An app keeps to its element]]). `host` is what the page gives the app:

| Field | Meaning |
|---|---|
| `base` | where the app is served, e.g. `/` or `/apps/shop/`; its API lies at `base + "api/"` |
| `user` | the account that is signed in |
| `server` | whom the app asks: `fetch`, `watch`, `account`, `signOut` ([[A page asks the server it is handed]]) |
| `signOut()` | ends the session and leaves for the sign-in page; absent where the page around the app offers it |
| `path()` | the part of the address that belongs to the app, e.g. `customers/c-1a2b3c4d` |
| `link(path)` | the address of a path, for an `href` |
| `go(path, { replace })` | go there; `replace: true` puts it in place of the current entry of the history (a redirect, a switched tab) |
| `back(path)` | the way back: to the entry before when it is of this app, else to `path` in place of the current one; absent on an older page |
| `onPath(changed)` | call `changed` when the path changes |

The app's own page is then a few lines that call `mount` with the address after `#` as path. In the dashboard the path is the address below the app's name, with a way back ([[Every place of the dashboard is a path with a way back]]).

## Light and dark

An app writes its colours with `light-dark(…)` and sets no `color-scheme` of its own. It follows the scheme it inherits: the system's on a page of its own, or the one a host chose for everything inside it. A host that changes the scheme fires `schemechange` on `window`, for an app that draws on a canvas.

## Other servers

Without `connect` in the contract a page reaches only this host: every answer carries a content security policy with scripts only from the host itself. `connect` names other servers the app's pages may talk to, e.g. `["wss://voice.example.com"]` — scheme `https` or `wss` and a host, no path, no wildcard.

## See also

- [[An app keeps to its element]] — what the app must not touch
- [[A page asks the server it is handed]] — why an app takes `fetch` and `watch` from `host.server`
- [[Every app builds from the widgets of the design system]] — what the app draws with
- [[The host adds the chat and run addresses to every app]] — what lies at `base + "api/"`

Source: host/README.md, "The frontend of an app: a module that is mounted", "The contract", "Signing in"; host/contract.py
