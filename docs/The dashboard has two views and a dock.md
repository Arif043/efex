# The dashboard has two views and a dock

> The dashboard is two views, the app menu and the chat with the workspace's agent, and a dock at the bottom that switches between them and holds every app that was started.

Part of: [[The dashboard]]

**The app menu** is a grid of tiles like a phone's home screen: one tile per app, plus eleven tiles of the
workspace itself:

- Context ("Kontext"): the notes (all notes, one note read or written, the graph of its links) and the files of
  the context, switched by "Notizen | Dateien"
- Inbox, with the number of what waits for a yes
- Automation
- Files: what the apps keep as files, one place per app that has any; the context's files are in Context
- Skill Store: the apps efex offers, taken in with a press ([[The Skill Store offers the apps efex provides]])
- Vault: keys of providers and tokens, by name
- Backups: copies of the workspace, made and brought back
- Record: what the host saw of the apps, for administrators only
- Activity Monitor ("Systemanzeige"): what the apps keep running, with processor and memory, stopped and started by an administrator
- Users: who may sign in, for an administrator
- Settings: the workspace's name, how it looks on this device, its apps, when the agent may call and its voice

An app's tile carries the number of points its check reports. A tile is dragged to another place, or onto
another tile to make a folder of the two. Each person has an arrangement of their own for each kind of device,
by the width of the window: mobile (below 720 pixels), tablet (below 1280) and desktop; its positions, folders
and widgets are its own. The workspace keeps them (`home`), so every device of a kind shows the same; a kind
with none yet begins as the browser's. Tiles and widgets are placed freely,
as on Android: one goes to the cell under the top left corner of its picture and stays there, gaps beside it
and all; what stood there moves to the free cell nearest to where it stood, or to a later page when this one
is full. While one is carried, the others move to where they would stand, and a pane of glass as large as it
shows the place it would take; they move only once it has rested a moment, so nothing slips away from under a
tile that is passing. A tile whose picture rests on another tile's picture a little longer makes a folder with it.
In an open folder a tile takes the place its picture is held nearest to, and the others make room the same way;
carried out of the folder it leaves it, the folder closes, and it is placed on the pages like any tile. An app's tile also has a
menu (right mouse button, the menu key, or a long touch) with "Clone", "Name and purpose" and "Remove".

Beside the tiles stand the widgets chosen in this browser: the right mouse button or a long touch beside the
tiles offers "Add widgets …", a gallery of every widget the workspace and its apps have.

The menu has pages, as on a phone. A page fills the screen to its edges, its tiles above the dots and the dock:
as many columns as the width holds (four on a phone) and as many rows as fit. A new app takes the first free cell; a place that does not fit a
narrower window is taken by a free cell there, and kept for a wider one. Pages are swiped through, turned with the arrow keys or with the dots
under them. While a tile or widget is carried, the edges of the pages beside this one stand at the sides of the
screen, at its very edges, as panes of glass with an arrow; resting at one, it lights up and turns the page; beyond the last
page it begins a new one. A page left
empty is gone. A new widget takes the first free place on the page in sight.

**The chat** is the conversation with the workspace's agent, which starts in `_agent/` of the root.

What scrolls glides under the wheel and the trackpad, as with Lenis: a turn of the wheel sets where it goes and
it eases there, its apps too. A finger and the keys scroll as the browser does, and so does everything for
whoever asked the system for less motion.

**The dock**, as on a phone or a tablet, holds the two views and beside them every app that was started. A
dot under an icon says the app runs; one bar marks the place you are in. An app opened from the menu fills the
screen above the dock. Quitting an app from the dock takes its page down; what the app keeps, and what the
host does for it without a page, goes on.

How the dock behaves is chosen in Settings and kept by the browser: "Hidden inside an app" (the default: it
comes up when the pointer meets the bottom edge of a computer, and on a phone or a tablet it always stays),
"Always in sight" or "Always hidden". A tablet behaves as a phone: by its touch screen, or by a screen no wider than
1024px, also with a keyboard and trackpad. On both the dock is a little smaller, and where its icons are more than
the screen is wide, its row is wiped sideways.

## See also

- [[The dashboard follows four product principles]] — why one tap reaches an app or the agent
- [[The workspace's agent starts in a folder of its own]] — the agent behind the chat
- [[The inbox is where a person stays in the loop]] — the tile with the count
- [[The host notes what nobody else sees in the record]] — the tile Record
- [[The activity monitor shows what runs beside the host and ends it]] — the tile Activity Monitor
- [[Files are listed, opened and added only through the app]] — the tile Files
- [[The context app keeps its own accent and a serif for notes]] — the tile Context
- [[A widget shows an app on the home screen after a template]] — the widgets beside the tiles

Source: PRODUCT.md, "Capabilities and Constraints"; web/static/js/app.js, home.js, pages.js, layout.js, drag.js, widget.js, widget-menu.js, dock.js, dock-menu.js, smooth.js, display.js, settings.js, monitor.js; README.md, "Several apps of one skill", "Commands" (the record); references/dashboard.md
