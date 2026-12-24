# A widget shows an app on the home screen after a template

> An app names widgets in its contract, each with a command that prints JSON and one of the templates `number` or `list`. The dashboard draws them beside the tiles; no code of the app runs on the home screen.

Part of: [[The app contract]]

As on macOS the app says what is in a widget and the dashboard draws it. An app names its widgets under `widgets`:

```json
"widgets": [
  { "name": "due", "title": {"en": "Due today", "de": "Fällig heute"}, "template": "list",
    "sizes": ["medium", "large"], "run": ["view", "due", "--limit={limit=8}"] },
  { "name": "leads", "title": "Open leads", "template": "number", "run": ["view", "leads-total"] }
]
```

- `template` is `number` or `list`. `number` prints `{"value", "label", "detail", "open"}`, `list` prints
  `{"items": [{"title", "detail", "open"}], "more", "empty", "open"}`.
- `sizes` are some of `small` (2×2 tiles), `medium` (4×2) and `large` (4×4); the first is where it begins.
  Without `sizes` a widget is small.
- `open` is a place in the app, its own address after its name (`c/c-1a2b`): a tap on the widget, or on a line
  of a list, opens the app there. A place that leads out of the app is dropped.

The host serves a widget at `GET <app>/api/widgets/<name>`. Its command may take values from the query, as a
route's does. The host hands on only the fields the template knows, each as text: a list keeps at most eight
lines that have a title. A command that fails or prints no object gives an error, and the record notes it.

**On the home screen** the right mouse button, or a long touch, beside the tiles offers "Add widgets …". The
gallery that opens shows every widget of the workspace and its apps side by side, each as it is now in the size chosen,
with its whole title under it; a press on one, or on its plus, adds it. On a
widget the same gesture offers its other sizes and "Remove widget". A widget is dragged like a tile. Nothing goes
into a widget, and a widget goes into no folder. A new widget takes the first free place on the page in sight; one made larger stays where it is and the others
make room; one higher than a
page is cut to its height. Which widgets stand where belongs to the arrangement of
the person and the kind of device, as the tiles do. A widget whose app is gone disappears. A widget looks again whenever its app says it has something new,
never in a rhythm.

The workspace offers its own widget: **Inbox** ("Eingang"), the newest of what waits, with the app each came from.

The templates are fixed on purpose. An app could bring its own element as a widget, but then foreign code would
run on the home screen, every widget would look different, and the home screen would grow slower with every app.

## See also

- [[app.json is the contract between a skill and a host]] — the other fields of the contract
- [[Routes map addresses under api to commands]] — how values of the query fill a command
- [[The dashboard has two views and a dock]] — the home screen the widgets stand on
- [[The inbox is where a person stays in the loop]] — what the workspace's widget shows

Source: host/README.md, "Widgets: an app on the home screen"; host/widgets.py; lib/commands.py (`widget-inbox`); web/static/js/widget.js, widget-menu.js, layout.js, home.js
