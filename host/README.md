# The host

Shows a skill in a browser. A skill describes itself in one file, `app.json`; a host serves it. The same
host serves one skill on its own or many side by side, each below its own address. People sign in with an
account. Python 3.9+ with FastAPI and uvicorn (`requirements.txt`), with `agents/`, which it uses for the
chat. It is part of efex and depends on nothing of any skill.

```python
from pathlib import Path
from host import Listen, serve

listen = Listen(8377, Path.home() / "shop" / "accounts.sqlite")              # the port, and who may sign in
serve({"": (Path("skills/shop"), Path.home() / "shop")}, listen, "Shop")      # one skill, at /
serve({"apps/shop": (shop, store), "apps/notes": (notes, folder)}, listen, "OS")  # several
serve(lambda: apps_of(folder), listen, "OS")  # apps that may change while the host runs
```

Given a function instead of a dict, the host asks it again after every page command, on `POST <app>/api/changed`
and every few seconds: an app that is named now is mounted, one that is named no more or works elsewhere is
taken out, its agents and its worker ended. An app that cannot be mounted while the host runs is left out and
tried again; at the start it is an error.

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
| `check` | `run`: a command, exit code 0 means nothing is open. `lines`: a pattern, only matching lines count. `advice`: added for the agent. `fresh: true`: the agent is told only what was not open when the user's message came, for an app where open points are normal |
| `chat.instructions` | what the agent is to know, with the same three names filled in. The host writes it into `AGENTS.md` of the folder the agent starts in, between two marks, at every start; `CLAUDE.md` there is a link to it. Both agents read it by themselves, also after a long conversation was shortened, and so does an agent a person starts in that folder. |
| `chat.folder` | a folder below the working directory the agent starts in, e.g. `_agent`. For an app whose working directory lies above other apps: agents read the instructions of every folder above them, so what is meant for this agent alone must not stand above the others |
| `chat.attached` | told to the agent with attached files, e.g. how the skill keeps one |
| `chat.tools` | what the agent may use without a question beyond its command line and reading, e.g. `["WebSearch", "Bash(agent-browser *)"]` |
| `chat.subagents` | a folder of the skill, by convention `agents`, with subagents the agent may hand work to (below) |
| `chat.delegates` | `true` for an app whose agent hands work to other apps: its commands get `HOST_URL` and `HOST_TOKEN`, and Codex may reach the network |
| `workers` | commands the host starts with itself and ends with itself, each a process of its own under a name in lower case: `{"listen": ["listen"]}` for an app that waits for messages, `{"listen": ["listen"], "sync": ["sync", "--every=60"]}` for two. Each must end on a plain kill |
| `connect` | other servers the app's pages may talk to, e.g. `["wss://voice.example.com"]`: scheme `https` or `wss` and a host, no path, no wildcard. Without it a page reaches this host only |
| `lifecycle.onMounted` | a command the host calls when the app comes into it. `{url}` is the address the app calls when it has something new; the call carries nothing, it only says "look". `{hooks}` is the address its webhooks stand under, as a service outside reaches it. `{log}` is the file it appends to what it has to say. A composer may hand further values (`serve(..., told=…)`), e.g. efex `{notes}`; write them with a default, `--notes={notes=}`, so the app also comes into a host that has none. All of them are the app's to keep or to leave out: without a host it has none |
| `webhooks` | addresses anybody outside may call, each with the command that answers: `{"telegram/{account}": ["webhook", "telegram", "{account}"]}`, see "Webhooks" |
| `lifecycle.onUnmounted` | a command the host calls when the app leaves it: nobody is to be called any more |
| `lifecycle.onTick` | a command the host calls every minute and at once when the app has something new. It prints the runs the app orders for its own agents: `{"runs": [{"id", "agent", "prompt"}]}`. `agent` is empty for the app's main agent, else the name of one of its subagents, which then works on its own (below) |
| `lifecycle.onResult` | a command the host calls when an ordered run ended, `{id}` filled in, with `{"id", "state": "done"\|"failed", "answer"}` on its input |
| `files` | `list`, `open`, optional `add`: commands through which a page shows the app's files and may add one (below) |
| `backup` | `save` and `restore`: commands that write a copy of everything the app keeps into the folder given as `{folder}`, and bring the app back to the copy in it: `{"save": ["backup", "--to={folder}"], "restore": ["restore", "--from={folder}"]}`. Both are needed. The host only reads them (`app.backup_save`, `app.backup_restore`); a composer decides when to run them and where the copies lie |
| `secrets` | values the composer keeps for the app, e.g. a key: `{"key": {"env": "VIZYON_BLOG_KEY", "title": {"en": "API key", "de": "API-Schlüssel"}}}`. With `serve(..., secrets=…)`, `(app, name) -> value`, every call, worker and agent of the app gets each in its variable, asked anew at every call (an agent: when it starts); empty while the composer lacks it, so the app knows the value is not its own to keep. Never an argument. Without a composer that keeps them the variable is not set and the app keeps its secret itself |
| `search` | a command that finds what the app holds: `["search", "--text={text}"]`. It prints `{"items": [{"title", "detail", "open"}]}`, the best first, `open` as in a widget. The host only reads it (`app.search`, `finding.found(app, cli, words)`); a composer decides where it is asked, efex in Spotlight |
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

## Chats that are kept

A host may be given a keeper (`keeping.py`, `serve(..., keeper=…)`). For the apps it names, the host hands it every
message of a person and what the agent answered (its events, text in one piece), and the session the agent
answered under, so a chat goes on where it stopped after the host started anew. A chat belongs to the account
that began it. `GET chat/info` says `"kept": true` there, `GET chat/list` lists the chats of the account,
`GET chat/turns?chat=…` gives what was said, `POST chat/remove` removes one. efex keeps the chats with the agent of
the workspace, in the root's store.

`chat/list` gives of every chat `id`, `title`, `changed`, `apps` (the names of the apps whose agents worked in it)
and `state`: `"working"` while an answer is coming, `"waiting"` while that answer stands at a question, `"failed"`
if the last answer ended in an error or with work the check still found open, else `""`. `?find=…` lists only the
chats with these words in their name or in what was said. The chat page shows the chats used last before the first
message of a new chat, and all of them under "Chats", by day and with a field to search in.

A chat is listed by a name. Until its first answer is there, that is how its first message begins. Then the host asks
an agent once for a few words that say what the chat is about (`keeping.named`, `AgentChat.aside`): the agent that
answered the chat, else the next that takes turns, with its quickest model (Claude Code: Haiku, Codex: Luna) and
without its tools. The pages of the app hear of the name over
`/changes`. No agent, or no usable answer: the chat keeps the name it has, and is asked for again after its next answer.

The answer in a kept chat does not hang on the page that asked (`answers.py`): the agent works to the end when
the page is loaded anew, closed or cut off, and `chat/stop` is what stops it. `chat/turns` and `chat/list` say
`"running": true` while an answer is coming, and `POST chat/join` reads it from its beginning, on any device of
the account. The chat of an app that is not kept ends its answer with its reader, as before.

## An agent that works for another one

The agent of an app that delegates hands a task to the agent of another app through the host (`POST chat` of that
app). Its own process knows the chat it works in as `$HOST_CHAT`; a call that names it as `"for"` is watched there:
every text, step, question and check of the agent that works is passed into the stream of that chat as an event
`handed` (`id`: the kind of the event, `detail`: the name of the app), and `done` when it ended. The chat page
shows them as a block that fills while the agent works and folds when it is done.

## Webhooks

An app that is told things by a service outside, a messenger that hands over a new message, names an address
for it in its contract. The host serves `<app>/hooks/<address>` without a sign-in, for GET and POST, and calls the
command with the call on standard input:

    {"method": "POST", "path": "telegram/main", "values": {"account": "main"}, "headers": {…}, "query": {…}, "body": "…"}

What the command prints goes back: `{"status": 200, "body": …}`, a text or anything JSON holds; nothing printed is
a plain 200. Both are plain JSON: the command needs nothing of the host to read the one and print the other.
The app tells the service its address in `onMounted`, which takes it as `{hooks}`: the name the host is
reached by from outside, or its address on this computer if it has none.

- Whether a call is genuine only the app can tell: every service signs in its own way. Headers (names in lower
  case) and the body reach it unchanged; it checks before it keeps anything.
- The host sets the limits: a call holds at most 1 MB of text, and one webhook takes 120 calls in a minute. A call
  that is refused for that, and a command that breaks, are noted.
- After a call that was answered the app is looked at, as when it wakes the host: its events are fetched and it
  is asked what it wants done, so nothing waits for the minute.

## What the host notes

A host calls every command of an app and sees what nobody else does: that a callback of the lifecycle broke, that
an event did not fit the contract, what a worker printed and that it ended, that an app could not be mounted, that
a run began and how it ended. It hands each of these to its subscriber (`Subscriber.noted(app, level, source,
text)`, level `info`, `warning` or `error`), which keeps them; efex shows them as the record. Without a subscriber
nothing is kept. A note never breaks what it is about.

An app says what it has to say without knowing the host. When it comes into one, `onMounted` hands it the name
of a file as `{log}`, and the app keeps it beside the address it wakes the host with:

    "onMounted": ["subscribe", "--url={url}", "--log={log}"]

From then on it appends one line of JSON for every entry:

    {"level": "warning", "source": "telegram", "text": "The token of the Telegram account ends in three days."}

The levels are `debug`, `info`, `warning` and `error`; `source` says where in the app it comes from. An app that
was handed no file, because no host runs it, says the same on standard error: the file is the one thing it knows,
and it may be missing. The host takes what stands there after every command it called and at every look at the
app, also what a command wrote that somebody else started, and notes it under the name the app is mounted with
(`logs.py`). `onUnmounted` makes the app forget the file.

What a worker writes to standard error is noted as an error, lines that come together as one entry; what it
prints otherwise as info. Each is noted under the name its app gives it (`worker listen`). An exception no script caught is logged as an error without the app doing anything (`caught/sitecustomize.py`, which the host puts on the path of the processes it starts), and a
command of a page that fails is noted with what it printed: the page is told, and so is the record.

A route of the contract with `"admin": true` is answered to administrators only, for what may hold other people's
data. A `post` route with `"upload": true` takes a file as its body (its name in the header `x-name`, further
values in the query): the host holds it in a folder of its own while the command runs and names it `{path}` and
`{name}`; a `{path}` the request gives is never used. The command's output is the answer, as JSON if it is JSON.
An app whose `app.json` is another file than when it was mounted, because a new version of its skill replaced the
old one, is mounted anew.

## What runs beside the host

A command of an app ends with its request. What outlives one is kept by the host alone: the workers of the apps, the
processes of the agents (of a chat, of a helper, of a run an app ordered) and the runs that wait. `Processes(host)`
(`processes.py`) lists them with what each takes, counted with every process it started: processor in percent of one
core between two looks, memory in bytes, read from `ps` on macOS and from `/proc` on Linux.

| Address | What it does |
|---|---|
| `GET /processes` | `{measured, cores, host, apps: [{prefix, name, title, waiting, processes}]}`; a worker among `processes` carries the `name` its app gives it |
| `POST /processes/stop` | `{app, kind: "worker", name}` ends a worker until it is started; `{app, kind: "agent", chat, helper}` ends an agent's process |
| `POST /processes/start` | `{app, name}` starts a worker of the app, anew if it runs. An app with one worker needs no `name` |

Only an administrator is answered, and never an agent's token. An agent that waited loses its process and keeps its
conversation; one that answered stops there; a run an app ordered is reported to the app as failed. Each is noted in
the record with who did it. In efex this is the page "Activity Monitor".

## Work an app orders for its own agents

Two kinds of automation meet in a host. What whoever composes the apps sets up starts *their* agent on an event of
an app (in efex: the app "Automations"). What an app does by itself, on a schedule or on something that happened in
it, is done by the app's *own* agents, and the app orders it through its lifecycle:

- The app keeps what it wants done. It never calls the host to start anything: the host asks `lifecycle.onTick`,
  every minute and whenever the app wakes it, and begins each run it has not begun yet.
- One run of an app works at a time, at most 20 an hour. A permission a run asks for is refused: nobody watches.
- The app lists a run until `lifecycle.onResult` told it what came of it. After a host that fell it is done again.
- An order may name its driver: `"by": "codex", "model": "…"`, an agent of this computer and one of its models
  (the page finds them under `api/chat/info`). Without `by` the agents take runs in turn.
- A subagent named in an order works without the app's main agent in between. It may read, and use what the
  contract (`chat.tools`) and its own head name, but never the app's command line: the app puts its report where
  it belongs.
- What an app orders reaches its own agents only. An app's agent never starts another app's agent or the agent of
  who composes them; it can only raise an event, like any change of its app does.

## Events: what an app reports, for one subscriber

An app may declare events with typed arguments. It keeps them itself; the host asks for those after a cursor.

```json
"lifecycle": {
  "onMounted": ["subscribe", "--url={url}"],
  "onUnmounted": ["unsubscribe"]
},
"events": {
  "read": ["events", "--since={cursor=0}"],
  "types": { "deal.won": { "title": { "en": "Deal won", "de": "Deal gewonnen" }, "args": { "customer": "text", "value": "number" } } }
}
```

- `title` is the name people read. It is a text or one per language: `{"en": "Deal won", "de": "Deal gewonnen", "tr": "Fırsat kazanıldı"}`;
  a language that is missing is read in English.
- `read` prints `{"events": [{"id", "type", "time", "args"}], "cursor": n}`.
- Argument types: `text`, `id`, `date`, `number`, `bool`. An event of an undeclared type or with a wrong
  argument is a defect of the app: it is not delivered and noted in `Pump.rejected`.
- `lifecycle.onMounted` hands the app an address on this computer, `<app>/api/events/wake`. The app calls it, without
  data and without a key, when a command raised something. The call only wakes the host; the events stay with
  the app until they are fetched. So nothing is lost while no host runs, and an app alone calls nobody.
- The host also looks after every page command and every answer of an agent, and every minute for
  events that no command raises (a day that has come).

A host has one subscriber or none: `serve(apps, …, subscriber=lambda host: MySubscriber(host), cursors=…)`.
`Subscriber.receive(event)` gets every checked `Event(app, id, type, time, args)`; `Subscriber.idle()` is called
every few seconds and after each delivery. `cursors` (`get(app)`, `set(app, n)`) remembers how far each app was
read; the default forgets it when the host stops.

## What an agent may not read

An agent reads what the user may. `serve(..., closed=…)`, `(app) -> [paths]`, names the folders and files the agents of
an app may not read whatever they are told, e.g. those of the other apps. It is asked at every start of an agent. Claude
Code gets deny rules, Codex a permission profile; Pi cannot be held. Without it nothing is closed.

What an answer took reaches the subscriber as `Subscriber.used(app, chat, owner, agent, model, session, fresh, used)`;
`owner` is the chat the work was for, `used` an `agents.Used`.

## The design system: one look for the workspace and every app

`web/ui/` holds the widgets every app and the workspace build from. A host serves them below `ui/` of every
app, beside the chat below `kit/`. Look at all of them on one page: `<base>ui/demo.html`.

```js
import { tokens } from "../ui/all.js";   // registers every widget
static styles = [tokens, css`:host { --ui-accent: #6b4ee6; --ui-fill: #6b4ee6; }`];   // an app's own is its accent, nothing else
```

| Widget | What it is | Says |
|---|---|---|
| `<ui-group heading foot>` · `<ui-row label detail>` | rows that belong together in one box (slot `tools`: what can be done with all of it, beside the heading); a row has its label left and its control right (`wide`: the whole width; slot `lead`: an icon; `href`: it leads somewhere; `press`: it is pressed like a button; `current`: it is the one that is open; `drag`: it can be dragged) | |
| `<ui-button kind icon label pressed popup expanded>` | a push button; `filled` the one thing to do, `quiet` stands back, `bad` removes; `icon`: an icon alone, round, named by `label`; `pressed`: it is on; `popup`, `expanded`: it opens a menu, and whether that is open | `click` |
| `<ui-select .options value label>` | one of many, as a pop-up button; options are `[[value, text]]`; a value that is none of them becomes the first | `change` |
| `<ui-segmented .options value label compact .off>` | one of a few, all in sight; an option may bring an icon (`[value, text, icon]`); `compact` shows the icons only; `.off` names what cannot be chosen now | `change` |
| `<ui-switch checked label>` | on or off, at once | `change` |
| `<ui-slider min max step value label>` | a value on a line | `input`, `change` |
| `<ui-input value placeholder label type name required minlength autocomplete>` | one line of text; the slot `lead` takes an icon before the words; `check()` says whether it is filled as it must be | `input`, `change`, `enter` |
| `<ui-text value placeholder label rows name required>` | several lines of text, growing with what is written | `input`, `change` |
| `<ui-toggles .options .values label>` | any number of a few, each pressed on or off (the days of a week) | `change` |
| `<ui-fold label detail meta open>` | a row that opens to show what belongs to it, a step further in; the slot `actions` takes what can be done with it | `toggle` |
| `<ui-sheet heading open wide>` | something to settle over the page; its buttons go into the slots `start` and `end` | `close` |
| `<ui-card heading detail meta>` | one thing on its own, with what can be done about it in the slot `actions`; `detail` a small line under the title; without a title the box alone; `--ui-gap` the room between its parts | |
| `<ui-more lines more less open>` | words that may be long (a prompt, an answer), cut after their first `lines` (6) and fading out there; a button with the words of `more` and `less` shows all and cuts again; what is only a little longer shows whole, without a button | `toggle` |
| `<ui-tag kind>` | a word that marks something (`accent`, `warn`, `bad`) | |
| `<ui-note kind>` · `<ui-empty heading text>` | a line that says what happened (`bad`: what went wrong) · what a place says while it is empty | |
| `<ui-split aside-open aside-main>` | the frame of an app: the slot `sidebar`, the page, the slot `aside` (e.g. the chat); `aside-open` shows the aside beside the page, `aside-main` puts it in the middle with the page as a rail beside it. Up to 1100px wide the aside lies over the page, up to 720px the sidebar is the tab bar | |
| `<ui-sidebar heading label>` · `<ui-sidebar-item icon href current badge alert>` | the places of an app, five at most; on a narrow window the tab bar of a phone. The slot `foot` takes what stands at the lower end. An item leads to `href`, or is pressed; `badge` is a number beside it, red with `alert` | `click` (an item without `href`) |
| `<ui-page heading detail back back-label>` | one page under a large title; `detail` a small line under it (the slot `detail` one that holds more than words); `back` the address one step up, `back-label` its name. Slot `tools`: buttons beside the title; slot `search`: a search field, on a narrow window a line of its own under the title. It does not scroll itself; `--ui-page-space` is the space under its head (18px); the way back is the part `back` | `back` (cancelable, before the way back is followed) |
| `<ui-list-detail open fill>` | a list (slot `list`) and beside it what is open of it. It follows its own width: under 680px it shows one column and carries `narrow`, then `open` shows the detail, otherwise the list. `fill`: it takes the height of its place and each column scrolls itself | |
| `<ui-menu .items label icon kind>` | a button that opens a menu of commands; items are a list, each `[value, text, kind]`; `bad` stands in red; the content of the element is what the button shows (`icon`: an icon alone, named by `label`). A popover under its button, moved by the arrow keys | `select` (with `value` set) |
| `<ui-toast text duration>` | a short line at the upper edge that says what just happened; comes when `text` is set, goes after `duration` ms (2200), later while the pointer is on it; heard by a screen reader | `close` |
| `<ui-badge alert>` | a number beside something; red with `alert` | |
| `<ui-banner text kind close-label>` | what went wrong, at the foot of the nearest positioned element over the page until it is dealt with; it does not go by itself, its × fires `close`; `kind="ok"` for what is done and should still be read; what it holds stands after the words (a button "Try again"); `--ui-banner-bottom` (20px); without `text` it is not there | `close` |
| `<ui-date value label name required optional min max time today-label none-label>` | a day (`YYYY-MM-DD`), a field that opens a month to choose from: arrows turn the month, a list the year; the arrow keys move a day or a week, Page Up/Down a month; `optional` offers "None"; `time`: a ui-time beside it, the value `YYYY-MM-DDTHH:MM`; `check()` | `change` |
| `<ui-table .columns .rows label sortable>` | things in columns: columns `{ label, num }` (`num` at the right in figures of one width), rows arrays of cells, a cell what it shows or `{ show, by }`; rows alternate; `sortable`: a press on a name sorts by it. Drawn into the element itself, so a cell keeps the styles of its page; scrolls sideways where it is wide | |
| `<ui-ring value total kind label>` · `<ui-meter value series>` | how many of a whole as a ring with the numbers in it, `kind` `ok`, `warn` or `bad`; `--ui-ring` its size (92px) · one share from 0 to 1 as a thin bar in the colour of a series (1 to 5, else the grey of the rest) | |
| `<ui-columns .columns .series .format value label>` | stacked columns over a scale: columns `{ id, label, title, values }` with `values` `{ series: number }`, series `{ name, title, rest }` from the bottom up, `format` a number as people read it; a press on a column sets `value` to its id | `change` |
| `<ui-days .dates weeks label none more empty>` | the days of the last `weeks` (14) from Monday on, darker where more of `dates` fall on a day; `none` and `more` the words of its key, `empty` what a day without any says | |
| `<ui-actions .items label>` | what can be done with one thing in a list without opening it; items are `[value, text, kind]`. A menu at a right click, a long press or the context menu key; wiped aside with a finger, buttons at its right edge (all of up to three, else the first and the last). `--ui-actions-radius` rounds them as the thing | `select` (with `value` set) |
| `<ui-activity label>` · `<ui-progress value label ring>` | something at work for an unknown time, a turning ring of spokes in the size of the words · how far something has come, `value` from 0 to 1 on a line (`ring`: a small circle); without `value` it runs on | |
| `<ui-placeholder rows lines avatar box label>` | what is still coming: grey bars where its words will stand, with a light going over them; `rows` things of `lines` lines, `avatar` a round picture before each, `box` one block for a picture | |
| `<ui-avatar name src>` | whom something is with: the picture, else the first letters of the name; slot `badge` a small mark at its lower right; `--ui-avatar` its size (40px) | |
| `<ui-messages label>` · `<ui-bubble out bad by meta>` · `<ui-composer value placeholder label send-label disabled>` | a conversation: the bubbles, scrolling to the newest (`end()`); one message, `out` sent from here, slot `media` what came with it, `meta` the line under it, `by` who wrote it, `bad` it went wrong; the field to answer in with its send button (⌘/Ctrl+Enter), slots `above` and `below` | `input`, `send` (the composer) |
| `<ui-drop label disabled>` | a place that takes dropped files; laid out by its own display; while files are over it, a dashed line and `label`, attribute `over` | `files` (with `files` set) |
| `<ui-stepper value min max step label name less-label more-label>` | a number made a step smaller or larger with − and +, held down it goes on; arrow keys, Home and End | `change` |
| `<ui-tiles label>` · `<ui-tile icon heading href badge alert empty>` | an overview as tiles: each part says in a few lines what is in it (one element per line, two lines of text at most), and leads to `href` or is pressed. Columns of at least 210px; under 520px of its own width two by two. `badge` a number, red with `alert`; `empty` what a tile without lines says | `click` (a tile without `href`) |
| `<ui-icon name>` | a line icon in the colour and size of the words around it; the names say what it shows (`people`, `calendar`, `chat`, …: `ICONS` in `icons.js`). `addIcons({ name: path })` adds one, `glyph(name)` draws one inside a widget. An app has no drawings of its own: its `icons.js` maps its names to these | |

Read what was chosen from the element: `event.target.value` (`checked` for a switch, `values` for toggles). The
widgets are no fields of a `<form>`: give each a `name` and read them where the button is pressed.

A row, sidebar item or tile with `href` and the `back` of a page follow their address with `followed` of
`ui/tokens.js`: in a new tab with ⌘ or Ctrl; otherwise they first fire `ui-open` on `window`
(`detail: { href, back }`, cancelable), so a page that routes itself, like the dashboard, takes the address
without loading anything; if nobody cancels it, the address is loaded.

`--ui-accent` colours links, marks and what is chosen; `--ui-fill` is the same hue where white words stand on it,
dark enough in both schemes for them to be read. An app that is no LitElement adopts the tokens into the shadow
root it draws in: `root.adoptedStyleSheets = [...root.adoptedStyleSheets, tokens.styleSheet]`.

A link to a note of the context, `[[Title]]`, is marked the same in every app: `ui-text` and `ui-input` mark
it as it is typed, and text an app only shows takes `marked(text)` from `ui/links.js` (with `linkStyles` in its
styles). The look is the design system's, `--ui-link` and `--ui-link-ground` in `tokens.js`, derived from the
accent; an app sets neither. The chat marks them too: in its field and in what is written in it.

**Spotlight** (`search()` opens it from a button; an item of the kind `ask` hands the words to the composer's agent, which
takes them with `taken()` at `ui-ask`) is on every page of the host that is signed in, without an app doing anything: `kit/session.js` puts
`<ui-spotlight>` (`ui/spotlight.js`) into the page. ⌘K, Ctrl+K, or `/` where nothing is being typed, opens it; it
asks `GET /spotlight` and opens an item at its address: a page that routes itself takes it without loading (it cancels `ui-open`, see `followed` in `ui/tokens.js`), on the same page only a part after `#` changes, else the address is loaded.
Opened while a text field has the cursor, ↩ on a note writes `[[Title]]` there (⌘↩ opens it, ⇧↩ copies the link).

Rules: build from these widgets, not from native controls styled per app. One system, two densities: compact
controls with a pointer (the look of a Mac), larger ones on a touch screen (the look of a phone); `tokens.js`
holds both. Colours follow the scheme in force (`light-dark()`). An app uses a face or a surface of its own
only where its owner asked for it. A widget that is missing is added here, not in an app.


## The frontend of an app: a module that is mounted

`frontend.module` in `app.json` names an ES module below `static`. It exports one function:

```js
export async function mount(target, host) { … }
```

- `target` is an element or a shadow root. The app draws only inside it and brings its own style sheets, so
  a page of another design can take it in; a shadow root keeps both styles apart.
- Light and dark: an app writes its colours with `light-dark(…)` and sets no `color-scheme` of its own. It then
  follows the scheme it inherits: the system's on a page of its own, or the one a host chose for everything
  inside it. A host that changes the scheme fires `schemechange` on `window`, for an app that draws on a canvas.
- `host` is what the page gives the app:

| Field | Meaning |
|---|---|
| `base` | where the app is served, e.g. `/` or `/apps/shop/`; its API lies at `base + "api/"` |
| `user` | the account that is signed in |
| `server` | whom the app asks: `fetch(url, init)`, `watch(base, changed)`, `account()`, `signOut()`, as `browser` of `kit/server.js` has them. Absent on an older page: then the app takes `browser` |
| `signOut()` | ends the session and leaves for the sign-in page; absent where the page around the app offers it |
| `path()` | the part of the address that belongs to the app, e.g. `customers/c-1a2b3c4d` |
| `link(path)` | the address of a path, for an `href` |
| `go(path, { replace })` | go there; `replace: true` puts it in place of the current entry of the history (a redirect, a switched tab) |
| `back(path)` | the way back: to the entry before when it is of this app, else to `path` in place of the current one; absent on an older page |
| `onPath(changed)` | call `changed` when the path changes |

The app keeps to its element: no access to `document.body`, no events on `window`, stored choices under a
key that begins with `base`. Its own page is then a few lines that call `mount` with the address after `#`
as path; a page that hosts it may hand it a path of its own, as the dashboard does with real paths (`/<app>/…`).

Known limit: the app's media queries follow the window, not the element it stands in.

### The demo of an app

`frontend.demo` lets the demo of the dashboard (`demo/build.py --app <skill>`) show the app with made-up data:

```json
"demo": { "seed": "demo/seed.json", "views": { "cards/{id}": "board.columns[].cards[].id" }, "module": "js/demo.js" }
```

| Key | Meaning |
|---|---|
| `seed` | a JSON list of steps, each `{"run": [command, …]}` of the app's command line, with `stdin` or `stdin_base64` (a file of the skill, sent as base64) for its input. `"as": "name"` keeps the first line the step printed, for `{name}` in a later step, e.g. an id the app chose |
| `views` | GET routes with a placeholder, each with where its values lie in what the other routes answered: the first part an address below `api/`, `[]` walks a list. Every GET route without a placeholder is read anyway |
| `module` | optional, an ES module below `static` that answers in memory: `ran(command, positional, options, stdin, get)` for `POST run`, `got(path, query, get)` for a GET it works out itself (e.g. with filters), `posted(path, body, get)` for another POST. `get` holds the recorded answers by their address and is changed as the command line would change it; `undefined` means the demo does not take it |

The app takes the server from `host.server`, so its page asks the demo's server and none in the network. What
it runs without a `module`, or what the module does not take, is refused with "Not possible in the demo."

## What the host adds to every app

| Address under `api/` | What |
|---|---|
| `GET chat/info` | the agents, whether speech recognition is there, the app's own fields |
| `POST run` | a command of `commands`: `{command, positional, options, stdin}` |
| `POST chat` | a message to the agent, answered as a stream of events (see `agents/README.md`) |
| `POST chat/answer`, `chat/stop`, `chat/end` | a permission question, stop the answer, end the conversation |
| `GET chat/list`, `chat/turns`, `POST chat/remove`, `chat/join` | the kept chats of the account (`?find=` words to find them by), what was said in one, remove one, read the answer that is coming (see "Chats that are kept") |
| `POST chat/attach`, `chat/file` | a file for the chat (the body), and that file again for a preview |
| `POST chat/memo` | what was spoken, as sound of 16 kHz in 16-bit numbers, answered with its text (`speech.py`: whisper.cpp on this computer) |

The chat of `agents/web/` is served below every app at `kit/`, e.g. `kit/chat.js`.

Every call under `api/` needs a session (below). Static files need none. The sign-in page shows `favicon.png` of the app at the root as its icon, if that app serves one. After each answer of the agent the host runs `check`; open work goes back to the agent once.

## Subagents: who an app's agent hands work to

A skill brings its subagents itself, in the folder `chat.subagents` names. Each is one Markdown file: a head with
`name`, `description`, `tools` and optionally `model`, `effort`, `maxTurns`, then what the subagent is told. The
host knows this definition and nothing more (`subagents.py`).

How a kind of agent takes a subagent is that kind's own matter, in `agents/`. The host says once what an app's
agent may do, as a brief (`agents/agent.py`: `Brief`: the one command line, the tools, the helpers, the network, where
it may write), and every kind makes of it what it can. Today there are two: Claude Code is handed the definitions
with every start and may use exactly these (`Agent(<name>)`); Codex reads a role, a `.toml` beside each file, its
name with underscores, named to it as a setting of that start. A kind that needs such a form writes it from the
Markdown. The forms are committed with it and never changed by hand:

```bash
python3 -m host.forms agents
```

A served host also puts every subagent of its apps where the user's own agents find them, each kind in its own
place (`~/.claude/agents/<name>.md`, a link to the skill's file; `~/.codex/agents/<name>.toml`, a copy), whenever an
app is mounted. So an agent a person
starts by hand in any folder has the same helpers. A file somebody else wrote under such a name is left.

A skill's text should not rely on a subagent being there: it says what to do where none can be started.

## Files: what an app keeps, shown in one place

An app that keeps files may say so, for a page that shows the files of several apps or its own:

```json
"files": { "list": ["files", "--folder={folder=}"], "open": ["file", "--name={name}"],
           "add": ["file-add", "--from={path}", "--folder={folder=}", "--name={name=}"] }
```

- `list` prints `{"folders": [{"name", "title"}], "files": [{"name", "title", "size", "modified"}]}` for one folder,
  the top one without `folder`. A name is whatever the app understands; the title is what people read.
- `open` prints `{"path": …}`; the host hands that file back as for a preview (`POST api/files/open` with `{name}`).
- `add`, optional, takes a file a page uploads. The page sends `POST api/files/add`: the bytes are the body, the
  headers `x-name` and `x-folder` carry the file's name and the folder (URI-encoded). The host holds the upload in
  a temporary folder of its own only while the app's command runs, with `{path}` filled in, and deletes it after.
  What the command prints is the answer. An app without `add` takes no uploads.

A file here is a document someone put into the app: an offer, a picture, a PDF. A text an app works with lies in
its database and is no file. The host never reads or writes an app's folders itself: a file is listed, opened and
added only through the app's commands, and what the app does with an added file is its own. efex names `files`
for the files of its context.

## Widgets: an app on the home screen

An app may name small views of itself, which a dashboard draws beside its tiles, as macOS does. The app says
what is in one, the host draws it after a fixed template, so no code of the app runs on the home screen:

```json
"widgets": [{ "name": "due", "title": {"en": "Due today", "de": "Fällig heute"}, "template": "list",
              "sizes": ["medium", "large"], "run": ["view", "due", "--limit={limit=8}"] }]
```

- `template`: `number` prints `{"value", "label", "detail", "open"}`, `list` prints
  `{"items": [{"title", "detail", "open"}], "more", "empty", "open"}`.
- `sizes`: some of `small` (2×2 tiles), `medium` (4×2), `large` (4×4); the first is where it begins, `small`
  without any.
- `open`: a place in the app, its address after the app's name; a tap opens it. One that leads out of the app is
  dropped.

`GET <app>/api/widgets/<name>` runs the command, with values of the query as a route's, and answers with only
the fields its template knows, each as text; a list keeps at most eight lines with a title. A command that fails
or prints no object is an error the record notes. `widgets.listed(app)` gives a page the widgets an app offers.

## Pages hear of changes, they do not ask

No page asks in a rhythm. A page opens one stream for the whole host, `GET /changes` (server-sent events, needs
a session), and the host says on it where something changed: `data: {"place": "apps/shop"}`, `""` for the app at
the root. The page then fetches what it shows of that app. In a page: `host.server.watch(base, changed)`, which for the
browser is `watch` of `kit/changes.js`.

The host says so
- when an app wakes it (the address of `onMounted` is given to every app, with or without a subscriber),
- after every page command and every answer of an agent,
- when `POST <app>/api/changed` is called, for something that changed outside the host (an app's own command
  line run by hand or by an agent, with the key),
- and every minute for every app, for what nothing raises, like a day that has come.

## Signing in, and where a host may stand

A host is served by uvicorn with FastAPI, and whoever uses it signs in with an account. There is no way in
without one, also not on your own computer.

```bash
uv venv --python 3.14 .venv && uv pip install --python .venv/bin/python -r requirements.txt   # once
.venv/bin/python scripts/efex.py --root ~/workspace users add anna      # asks for the password
.venv/bin/python scripts/efex.py --root ~/workspace web                 # this computer and the LAN
```

Without the environment: `uv run --python 3.14 --with-requirements requirements.txt python scripts/…`.
A host started while nobody could sign in says so and how an account is made.

| Where | Start | What is in front |
|---|---|---|
| This computer and your own network (LAN) | nothing more | nothing: it listens on every address of this computer, reached at http://<address of this computer>:8400. The password crosses the LAN readable: only in a network you trust |
| This computer alone | `--bind 127.0.0.1` | nothing |
| A server (VPS) | `--public-name os.example.com` | a reverse proxy on the same computer that does TLS and passes on to the port: `deploy/Caddyfile`. As a service: `deploy/host.service` |
| Your own computer, for people in your VPN | `--bind <address of this computer in the VPN>` | nothing: the VPN encrypts. Never on an open network, the password would cross it readable |
| Your own computer, from the internet | `--public-name <name>` | a tunnel that does TLS and ends on this computer (Tailscale Funnel, Cloudflare Tunnel) |

What holds in every case:

- Without `--bind` the host listens on every address of this computer (0.0.0.0 and ::) and is reached from
  the whole network under an address of this computer or its name: alone, as `<name>.local` or in a
  domain of its networks (`search` in resolv.conf, e.g. `<name>.<tailnet>.ts.net` of Tailscale); other names are refused.
  With `--bind` it listens on that one address.
- Accounts lie in one SQLite file (`accounts.py`): of a password a scrypt hash with its own salt, of a session
  a hash of its key. A password has at least 12 characters and is asked for at the terminal, never given as an
  argument. `users add` for an existing name sets a new password and signs that account out everywhere.
- An account is an administrator or not. The first account is one; `users add <name> --admin` makes another.
  Administrators keep the accounts from a page too, through `/auth/` (below). The last administrator can
  neither be removed nor lose that role while other accounts exist. The command line `users` works whoever
  is signed in: whoever reaches it can always get back in.
- A session lasts 30 days and lives in a cookie no script can read (`HttpOnly`, `SameSite=Strict`; with a
  call under a public name also `Secure` and tied to the host by its `__Host-` name; under an address in
  the LAN the plain one). A call counts only under a name of
  the host, and one that changes something only if a page of the host sent it (`Origin`).
- Five wrong passwords for one name from one place block that pair for five minutes. A wrong name and a wrong
  password get the same answer after the same time.
- Every answer carries a content security policy: scripts only from the host itself.
- The agents of the host reach it with a key of this start (`HOST_URL`, `HOST_TOKEN` in their environment),
  which no person ever sees, and an
  app's wake call carries a key of its own, so nobody outside can make the host fetch events.
- One process, one worker: the conversations with the agents live in it. `GET /health` answers `{"ok": true}`.
- `Ctrl+C` or a plain kill closes the agents and tells the apps the host is gone.

| Address | Who | What |
|---|---|---|
| `GET /auth/me` | signed in | `{name, admin}` |
| `GET /spotlight?text=&language=&within=` | signed in | `{items: [{kind, title, detail, open, picture}]}`: what the composer's `finder` finds (`serve(..., finder=)`); without one, nothing. `within=1`: what every app has to be asked for, which a page fetches beside the first |
| `POST /auth/password` | signed in | `{current, password}`: your own password; every other session of yours ends |
| `GET /auth/users` | administrator | the accounts: `{users: [{name, admin, created}]}` |
| `POST /auth/users` | administrator | `{name, password, admin}`: a new account |
| `POST /auth/users/<name>/password` | administrator | `{password}`: a new password; that account is signed out |
| `POST /auth/users/<name>/role` | administrator | `{admin}` |
| `POST /auth/users/<name>/remove` | administrator | removes it and signs it out; never the account you are signed in with |

What an account does not give: everyone who signs in sees and changes the same data, and the agents run as
the one user that started the host, with that user's sign-in to Claude Code or Codex. For a team give the
agents API keys of the organisation (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY` in the service's environment)
instead of one person's subscription.

What a host answers is kept apart from HTTP: `core.py` defines a request and three replies (JSON, a file, a
stream of events), `api.py` answers in those, and `asgi.py` only translates.

## Parts

| File | What it holds |
|---|---|
| `contract.py` | `App`, `Route`, `load`: reads and checks `app.json` |
| `cli.py` | `Cli`: calls the command line; checks what a page asks to run |
| `routes.py` | matches an address, fills the command |
| `host.py` | `Host`, `Mounted`: a host and the apps in it |
| `core.py` | `Request` and the replies `Json`, `FilePart`, `Events`, apart from any server |
| `api.py`, `files.py` | the addresses under `api/`, answered in those replies |
| `asgi.py`, `asgi_auth.py`, `asgi_users.py` | the FastAPI application, signing in and out, keeping the accounts |
| `static.py` | the files a host hands out: an app's pages and the chat of the kit |
| `access.py` | who may call: `SessionAccess`, `SessionCookie` |
| `accounts.py`, `passwords.py` | `Accounts` with their sessions, `Throttle`, the hashing of passwords |
| `listen.py` | `Listen`: where, and the accounts; `Server`: uvicorn on that address |
| `team.py` | the options `--bind`, `--public-name` and the command `users` for a skill's command line |
| `workers.py` | the commands apps keep running beside the host |
| `processes.py`, `asgi_processes.py` | what runs beside the host, with processor and memory, and its addresses under `/processes` |
| `hooks.py` | the webhooks of the apps: the call to the command, its answer back, the limits |
| `answers.py` | the answers of kept chats, which go on without a reader and can be read again while they come |
| `keeping.py` | chats that are kept: what a keeper is asked, and the recording of an answer |
| `relay.py` | what an agent does that works for another one, passed into the chat of the one it works for |
| `logs.py` | what an app wrote into the file it was handed, collected for the record; `caught/` notes what no script caught |
| `testing.py` | a host on a free port and a caller that signs in, for tests |
| `web/`, `deploy/` | the sign-in page; examples for a reverse proxy and a service |
| `chat.py` | the agent of an app and the check after its answers |
| `shelf.py` | the files an app keeps: listed, opened and added through its commands |
| `widgets.py` | an app's widgets: what one shows now, as far as its template knows |
| `spending.py` | what every answer of an agent took, told to the subscriber with the chat it was for |
| `events.py` | `Event`, `Subscriber`, `Cursors`, `Pump`: fetching, checking and delivering events |
| `changes.py` | `Changes`: tells open pages where something changed |
| `attachments.py`, `speech.py` | files of a chat, speech to text |
| `run.py` | `mounted`, `host_of`, `serve(apps, Listen(…), title)` |
| `mounting.py` | the apps of a running host follow what its starter names |

Tests lie in `tests/` of efex; those that serve a host are skipped without FastAPI and uvicorn.
