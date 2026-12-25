# Every place of the dashboard is a path with a way back

> Every place of the dashboard has an address of its own, `/_vault` or `/<app>/customers/c-1`, that can be opened, shared and reloaded; Back walks the way that was taken inside a place and never leaves it.

Part of: [[The dashboard]]

**Places.** The address below the dashboard's base is the place it shows (`web/static/js/router.js`):

| Address | Place |
|---|---|
| `/` | the app menu |
| `/_agent`, `/_inbox`, `/_automations`, `/_files[/<app>[/<folder>]]`, `/_vault`, `/_record`, `/_monitor`, `/_users`, `/_settings` | the workspace's own pages |
| `/_notes[/n/<id>\|/f/<file>\|/a]` | the context: its notes, a note, its files, its agent |
| `/<app>[/<path>]` | an app; what follows its name is the app's own (`host.path()`) |

The workspace's own places begin with `_`, which no app name can. The first parts of the host's own addresses
(`api`, `apps`, `auth`, `changes`, `health`, `hooks`, `img`, `js`, `kit`, `login`, `processes`, `spotlight`, `ui`) are no app
name either: a root refuses them, with `add --name` as with `clone` (`lib/root.py`). An address of before, `/#/_vault`, is
taken over as `/_vault` when it is opened.

**The server.** A browser that opens a place asks the host for that path. A frontend that has no file there hands
its `index.html` back, with a `<base href>` relative to the address (`../../` for `/_files/<app>/invoices`), so
the page's own scripts and pictures are found from any depth and also when the host is served below a prefix.
Only a page that is opened gets it (`Sec-Fetch-Mode: navigate`, or HTML accepted): a script or picture that is
missing stays a 404. Without a session the page leaves for the sign-in page and comes back to the place after it.

**Going.** Inside the page nothing is loaded again: a link of the workspace (also inside an app's shadow root),
a row, tile or sidebar item of the design system, and an item of Spotlight are followed in the page. A link to a
file of the host, one with `download`, another site or a new tab are left to the browser. The design system asks
before it loads an address: it fires `ui-open` on `window` with `{ href, back }`, and the page that routes takes
it by cancelling it (`followed` in `ui/tokens.js`).

**The way back.** Every entry the workspace makes in the browser's history remembers the place it was made from.

- `go(path)` makes a new entry. `go(path, { replace: true })` puts the place into the current entry instead: for a
  redirect (the file just added or moved), for a tab that is switched, and for an app switched in
  the dock, as on a phone. One that leads to the place the current entry was made from goes back to it instead,
  so no place stands twice in a row. A `go` to the place that is shown makes none.
- `back(path)` is the Back of a page: when the entry before is of the same place (the same app or page of the
  workspace) it goes back to it, else it puts `path`, the top of that place, into the current entry. A Back inside
  an app walks the notes or folders that were opened in it and never leaves the app; after an address opened from
  outside it leads to the place's top. The back link of a `ui-page` is such a Back.
- The browser's own back, a swipe, and Android's back walk the same history.

The demo is served as plain files, where no server answers a path: it keeps its place after `#/`, with the same
`go` and `back` ([[The demo runs the dashboard against a server in memory]]).

## Why

An address that only lived after `#` could not be told apart from the page by a server, and every tap pushed a new
entry, so Back went in circles between a note and its list. With paths a place can be shared and reloaded; with
the place an entry came from, Back follows the way a person took and a switch between apps does not pile up.

## See also

- [[The dashboard has two views and a dock]] — what the places are
- [[The frontend of an app is a module that is mounted]] — `path`, `link`, `go`, `back` an app is handed
- [[Spotlight finds what the workspace holds on every page]] — items that open a place

Source: web/static/js/router.js, standalone.js, apps.js, dock.js; host/asgi.py (`_routed`), host/static.py (`entry_page`); host/web/ui/tokens.js (`followed`); lib/root.py (`RESERVED`); tests/js/router.test.mjs
