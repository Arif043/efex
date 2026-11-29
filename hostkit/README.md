# hostkit

Shows a skill in a browser. A skill describes itself in one file, `app.json`; a host serves it. The same
host serves one skill on its own or many side by side, each below its own address. Python 3.9+, standard
library only, beside `agentkit`, which it uses for the chat. It depends on nothing of any skill: copy both
folders into another project.

```python
from pathlib import Path
from hostkit import serve

serve({"": (Path("skills/crm"), Path.home() / "crm")}, port=8377, title="CRM")           # one skill, at /
serve({"apps/crm": (crm, store), "apps/notes": (notes, folder)}, port=8400, title="OS")  # several
```

The host never imports code of a skill. It reads `app.json` and calls the skill's command line, one process
per request. So two skills cannot disturb each other, and a skill may be written in any language.

## The contract: `app.json` in the skill folder

| Field | Meaning |
|---|---|
| `name` | lower case, also what tool lines in the chat call the command line |
| `title` | shown to people |
| `cli` | how the command line starts, relative to the skill folder. `"python"` is the host's interpreter |
| `workdir.option` | the option that names the working directory, e.g. `--root`. `workdir.env`: a variable given to the agent's commands |
| `static` | folder of the frontend, served at the app's address |
| `routes` | addresses under `api/`, each mapped to a command (below) |
| `commands` | what a page may run through `POST api/run` |
| `check` | `run`: a command, exit code 0 means nothing is open. `lines`: a pattern, only matching lines count. `advice`: added for the agent |
| `chat.preamble` | told to the agent before the first message. `{skill}`, `{workdir}`, `{call}` are filled in |
| `chat.attached` | told to the agent with attached files, e.g. how the skill keeps one |
| `chat.delegates` | `true` for an app whose agent hands work to other apps: its commands get `HOST_URL` and `HOST_TOKEN`, and Codex may reach the network |
| `description` | one sentence on what the app is for, read by a composing host and its agent |

`image` names a picture below `static` for the app's tile, square and without rounded corners; `icon` names a
drawing a host may use when there is no picture.

Everything else (`icon`, `image`, `frontend`, pages) is passed on unread under `app` in `api/chat/info`, for a
dashboard.

### Routes

```json
{ "get": "customers/{id}", "run": ["view", "customer", "{id}", "--journal={journal=50}"] }
{ "post": "document", "file": ["view", "document", "{id}", "--name={name}"] }
```

- `run`: the command prints JSON, which is the answer.
- `file`: the command prints `{"path": …}`; the host hands that file back for a preview.
- `{id}` takes its value from the address, the query or the JSON body. `{journal=50}` has a default.
- An argument that is only a placeholder must be a plain word. Free text goes inside an option,
  `--text={text}`: there it can never become an option of its own.

## Events: what an app reports, for one subscriber

An app may declare events with typed arguments. It keeps them itself; the host asks for those after a cursor.

```json
"events": {
  "read": ["events", "--since={cursor=0}"],
  "subscribe": ["subscribe", "--url={url}"],
  "unsubscribe": ["unsubscribe"],
  "types": { "deal.won": { "title": { "en": "Deal won", "de": "Deal gewonnen" }, "args": { "customer": "text", "value": "number" } } }
}
```

- `title` is the name people read. It is a text or one per language: `{"en": "Deal won", "de": "Deal gewonnen"}`.
- `read` prints `{"events": [{"id", "type", "time", "args"}], "cursor": n}`.
- Argument types: `text`, `id`, `date`, `number`, `bool`. An event of an undeclared type or with a wrong
  argument is a defect of the app: it is not delivered and noted in `Pump.rejected`.
- `subscribe` hands the app an address on this computer, `<app>/api/events/wake`. The app calls it, without
  data and without a key, when a command raised something. The call only wakes the host; the events stay with
  the app until they are fetched. So nothing is lost while no host runs, and an app alone calls nobody.
- The host also looks after every page command and every answer of an agent, and every five minutes for
  events that no command raises (a day that has come).

A host has one subscriber or none: `serve(apps, …, subscriber=lambda host: MySubscriber(host), cursors=…)`.
`Subscriber.receive(event)` gets every checked `Event(app, id, type, time, args)`; `Subscriber.idle()` is called
every few seconds and after each delivery. `cursors` (`get(app)`, `set(app, n)`) remembers how far each app was
read; the default forgets it when the host stops.

## The frontend of an app: a module that is mounted

`frontend.module` in `app.json` names an ES module below `static`. It exports one function:

```js
export async function mount(target, host) { … }
```

- `target` is an element or a shadow root. The app draws only inside it and brings its own style sheets, so
  a page of another design can take it in; a shadow root keeps both styles apart.
- `host` is what the page gives the app:

| Field | Meaning |
|---|---|
| `base` | where the app is served, e.g. `/` or `/apps/crm/`; its API lies at `base + "api/"` |
| `token` | the key of this start, sent as `X-Host-Token` |
| `path()` | the part of the address that belongs to the app, e.g. `customers/c-1a2b3c4d` |
| `link(path)` | the address of a path, for an `href` |
| `go(path)` | go there |
| `onPath(changed)` | call `changed` when the path changes |

The app keeps to its element: no access to `document.body`, no events on `window`, stored choices under a
key that begins with `base`. Its own page is then a few lines that call `mount` with the address after `#`
as path. In the CRM: `web/static/js/standalone.js` is that page, `web/static/embed.html` shows the app
inside a foreign page in a shadow root, below `#/crm/`.

Known limit: the app's media queries follow the window, not the element it stands in.

## What the host adds to every app

| Address under `api/` | What |
|---|---|
| `GET chat/info` | the agents, whether speech recognition is there, the app's own fields |
| `POST run` | a command of `commands`: `{command, positional, options, stdin}` |
| `POST chat` | a message to the agent, answered as a stream of events (see `agentkit`) |
| `POST chat/answer`, `chat/stop`, `chat/end` | a permission question, stop the answer, end the conversation |
| `POST chat/attach`, `chat/file` | a file for the chat (the body), and that file again for a preview |
| `POST chat/memo` | a recording, answered with its text (`speech.py`: whisper.cpp and ffmpeg on this computer) |

The chat of `agentkit/web/` is served below every app at `kit/`, e.g. `kit/chat.js`.

Every call under `api/` needs the token of this start in `X-Host-Token` and a local `Host`. Static files
need neither. After each answer of the agent the host runs `check`; open work goes back to the agent once.

## Parts

| File | What it holds |
|---|---|
| `contract.py` | `App`, `Route`, `load`: reads and checks `app.json` |
| `cli.py` | `Cli`: calls the command line; checks what a page asks to run |
| `routes.py` | matches an address, fills the command |
| `server.py` | `Host`, `Mounted`, the HTTP handler |
| `api.py`, `files.py` | the addresses under `api/` |
| `chat.py` | the agent of an app and the check after its answers |
| `events.py` | `Event`, `Subscriber`, `Cursors`, `Pump`: fetching, checking and delivering events |
| `attachments.py`, `speech.py` | files of a chat, speech to text |
| `run.py` | `mounted`, `host_of`, `serve` |

Tests: `tests/test_hostkit.py` with a tiny skill of its own, `tests/test_web_http.py` with the CRM.
