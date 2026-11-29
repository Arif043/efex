# hostkit

Shows a skill in a browser. A skill describes itself in one file, `app.json`; a host serves it. The same
host serves one skill on its own or many side by side, each below its own address. Python 3.9+, standard
library only, beside `agentkit`, which it uses for the chat; only a host for a team (below) needs FastAPI
and uvicorn. It depends on nothing of any skill: copy both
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
| `worker` | a command the host starts with itself and ends with itself, e.g. `["listen"]` for an app that waits for messages. It must end on a plain kill |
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

## A host for a team

Started plainly, a host is for one person on one computer: it listens on 127.0.0.1, prints an address with
the key of this start, and is served by Python's own HTTP server. That server is not made to face a network.

With `Listen(port, accounts=file)` — `--team` on a skill's command line — the same host is served by uvicorn
with FastAPI, and people sign in with an account instead of the key:

```bash
uv venv --python 3.14 .venv && uv pip install --python .venv/bin/python -r hostkit/requirements.txt   # once
.venv/bin/python scripts/aios.py --root ~/workspace users add anna      # asks for the password
.venv/bin/python scripts/aios.py --root ~/workspace web --team --public-name os.example.com
```

| Where | Start | What is in front |
|---|---|---|
| A server (VPS) | `--team --public-name os.example.com` | a reverse proxy on the same computer that does TLS and passes on to the port: `deploy/Caddyfile`. As a service: `deploy/host.service` |
| Your own computer, for people in your VPN | `--team --bind <address of this computer in the VPN>` | nothing: the VPN encrypts. Never on an open network, the password would cross it readable |
| Your own computer, from the internet | `--team --public-name <name>` | a tunnel that does TLS and ends on this computer (Tailscale Funnel, Cloudflare Tunnel) |

What holds in every case:

- The host listens on one address you name, never on all. Without `--team` it refuses any but the local one.
- Accounts lie in one SQLite file (`accounts.py`): of a password a scrypt hash with its own salt, of a session
  a hash of its key. A password has at least 12 characters and is asked for at the terminal, never given as an
  argument. `users add` for an existing name sets a new password and signs that account out everywhere.
- A session lasts 30 days and lives in a cookie no script can read (`HttpOnly`, `SameSite=Strict`; with a
  public name also `Secure` and tied to the host by its `__Host-` name). A call counts only under a name of
  the host, and one that changes something only if a page of the host sent it (`Origin`).
- Five wrong passwords for one name from one place block that pair for five minutes. A wrong name and a wrong
  password get the same answer after the same time.
- Every answer carries a content security policy: scripts only from the host itself.
- The agents of the host still reach it with the key (`HOST_URL`, `HOST_TOKEN` in their environment), and an
  app's wake call carries a key of its own, so nobody outside can make the host fetch events.
- One process, one worker: the conversations with the agents live in it. `GET /health` answers `{"ok": true}`.
- `Ctrl+C` or a plain kill closes the agents and tells the apps the host is gone.

What an account does not give: everyone who signs in sees and changes the same data, and the agents run as
the one user that started the host, with that user's sign-in to Claude Code or Codex. For a team give the
agents API keys of the organisation (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY` in the service's environment)
instead of one person's subscription.

Both servers share everything but HTTP itself: `core.py` defines a request and three replies (JSON, a file,
a stream of events), `api.py` answers in those, and `server.py` and `asgi.py` only translate.

## Parts

| File | What it holds |
|---|---|
| `contract.py` | `App`, `Route`, `load`: reads and checks `app.json` |
| `cli.py` | `Cli`: calls the command line; checks what a page asks to run |
| `routes.py` | matches an address, fills the command |
| `host.py` | `Host`, `Mounted`: a host and the apps in it |
| `core.py` | `Request` and the replies `Json`, `FilePart`, `Events`, apart from any server |
| `api.py`, `files.py` | the addresses under `api/`, answered in those replies |
| `server.py` | the standard library's HTTP handler, for one person |
| `asgi.py`, `asgi_auth.py` | the FastAPI application for a team, and signing in and out |
| `access.py` | who may call: `KeyAccess`, `SessionAccess`, `SessionCookie` |
| `accounts.py`, `passwords.py` | `Accounts` with their sessions, `Throttle`, the hashing of passwords |
| `listen.py` | `Listen`: where and for whom; picks the server |
| `team.py` | the options `--team`, `--bind`, `--public-name` and the command `users` for a skill's command line |
| `web/`, `deploy/` | the sign-in page; examples for a reverse proxy and a service |
| `chat.py` | the agent of an app and the check after its answers |
| `events.py` | `Event`, `Subscriber`, `Cursors`, `Pump`: fetching, checking and delivering events |
| `attachments.py`, `speech.py` | files of a chat, speech to text |
| `run.py` | `mounted`, `host_of`, `serve(…, listen=Listen(…))` |

Tests: `tests/test_hostkit.py` with a tiny skill of its own, `tests/test_web_http.py` with the CRM,
`tests/test_accounts.py`, and `tests/test_team_http.py` (skipped without FastAPI; run it with
`uv run --python 3.14 --with-requirements hostkit/requirements.txt python -m unittest discover -s tests`).
