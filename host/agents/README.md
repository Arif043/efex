# The agents of the host

Talk to coding agents from a program: start Claude Code, Codex or Pi without a terminal, pass messages, read
what they do as a stream of events, answer their questions, choose the model. Python 3.9+, standard library
only. The folder depends on nothing around it: copy it into another project.

```python
from pathlib import Path
from host.agents import AgentChat, ClaudeCode, Codex, Pool

chat = AgentChat([ClaudeCode(allowed_tools=("Read", "Glob")), Codex()], Pool(), cwd=Path.cwd(),
                 preamble=lambda: "You help with this repository.\n\n")
for event in chat.stream("claude", "What is in this folder?", chat="c1", model="sonnet"):
    print(event.kind, event.text)
```

## Parts

| File | What it holds |
|---|---|
| `agent.py` | `Agent`, the contract every agent fulfils: a program on the PATH that writes one event per line; `Model` |
| `claude_code.py`, `codex.py`, `pi.py` | the adapters. Pi keeps to no brief: it has no sandbox and asks nothing, so it may run any command and write wherever its user may. It therefore takes no turn when the choice is left open (`in_turn`), and is used only where it is named |
| `events.py` | `Event` and its kinds, `AgentError` |
| `live.py` | `Running` (one process), `Conversation`, `Pool` (kept conversations; an idle one loses its process, not its session) |
| `router.py` | `RoundRobin` and `AUTO`: the agents in turn, and the text for a hand-over |
| `chat.py` | `AgentChat`, the service a frontend or a script talks to |
| `web/` | the chat for a page: `chat.js` (`<agent-chat>`), `styles.js` with the design tokens, its parts, `vendor/lit.js`; `language.js` (which language the page speaks, and `words()` for a part's texts in it); `session.js` (who is signed in) and `changes.js` (`watch`: hear from the host that an app has something new) |

## The chat for a page: `web/`

The same chat for every skill: agent and model menus, the conversation with folded steps, questions for
permission, attached files with previews, dictation. It is one custom element, `<agent-chat>`, written
with [Lit](https://lit.dev) (`web/vendor/lit.js`, the official single file, BSD-3-Clause; no build, no npm).
The host serves the folder below every app at `kit/`.

```js
import "../kit/chat.js";

const chat = Object.assign(document.createElement("agent-chat"), { base: "/apps/shop/", token,
  tokens: { accent: "#17604a", fill: "#17604a", round: "8px" }, welcome: { title: "What is on?" }, starters: ["What is due today?"] });
chat.addEventListener("done", () => reload());
somewhere.append(chat);
```

It draws into its own shadow root: its styles and those of the page never meet. What it looks like
is handed over as **design tokens**. The property `tokens` sets them as variables on the element (`fillInk` becomes
`--chat-fill-ink`); a value may be a variable of the page, `"var(--accent)"`, so the chat follows the page
in light and dark. A page can also set them in its own style sheet. Without a token the default applies.

| Token | Is |
|---|---|
| `panel`, `sunk`, `material` | surfaces: menus and previews, the message field and quiet buttons, the back of a menu |
| `ink`, `muted`, `line` | text, secondary text, hairlines |
| `accent`, `accentSoft` | links and quiet buttons, the focus ring |
| `fill`, `fillInk` | the send button and the user's messages, and the text on them |
| `warnSoft`, `bad`, `badSoft` | notes of the check, errors |
| `radius`, `round`, `shadow`, `font` | corners of notes, corners of buttons and the field, what floats, the typeface |

The background is not the chat's: it shows the element it stands in.

| Property | Is |
|---|---|
| `base`, `token` | where the app is served and the key of this start |
| `welcome`, `starters`, `placeholder` | the words before the first message |
| `context` | `() => ({ label, prefix })` or `null`: what the page shows now. The label stands under the field with a checkbox, the prefix goes before the message |
| `tool` | `(text) => text`: how a step of the agent is worded |
| `named`, `pictured` | `(name) => text`: what an app is called and the address of its picture, for the agents that work for this one and for the list of kept chats |
| `wide`, `closable` | the chat is the page itself and keeps its content to a readable width; a close button is shown |
| `storage` | prefix of what the chat keeps in the browser, default `base` |

Events: `done` after every answer, `close` from the close button. `chat.suggest(text)` puts a text into the
field, `chat.ask(text)` begins a new conversation with it at once, `chat.ready` resolves when the agents are known, `chat.requestUpdate()` reads `context` again.

A page may hold several apps that each bring this file: the first one loaded names the element, the others
use it. Lit can be used by a skill's own pages too: `import { LitElement, html, css } from "../kit/vendor/lit.js"`.

The chat speaks German, English or Turkish, as `language.js` says: what a person chose for the browser, else the
browser's own. Its words stand in `locales/de.js` and `locales/tr.js` and are looked up by Lit's `@lit/localize`
(`vendor/lit-localize.js`, its runtime mode as one file, BSD-3-Clause). A skill's own pages take theirs in the same
way: `export const t = await words("shop", (code) => import(`./locales/${code}.js`))`.

## Events

Every agent is read into the same events: `fresh` (a conversation without memory starts), `text`, `tool`
(what the agent runs), `ask` (it wants permission; answer with `chat.answer(chat, event.id, allow)`. If its `detail`, the input as JSON, holds
`questions`, the agent asks the person something, as Claude Code's AskUserQuestion does: the chat shows each question
with its answers to choose from, and what was said goes back as `chat.answer(chat, event.id, True, {question: answer})`), `error`,
`gate` (the check after an answer found open work), `done`. `session` stays inside the service. With
Every answer begins with `agent`, the name of who gives it. With `"auto"` as agent `limit` may follow (the
label of an agent that is being left because its quota is used up), and then `agent` again for the one that
takes over.

## Conversations

`chat` names a conversation. The service keeps it: Claude Code as a running process, Codex by its session id.

| Event | Next message |
|---|---|
| `chat.end(chat)`, nobody went on with it for a day, a new service without a memory | new session |
| idle longer than the pool allows (15 minutes), `chat.stop(chat)` in the middle of an answer, a crashed process, another `model` | same session |

Idle time ends the process, not the conversation: a chat nobody writes in holds no agent, and the next message starts
one under the kept session id. So a person who comes back after a break is still known; how large the context of a long
conversation grows is the agent's own care. `Pool(idle_seconds, kept_seconds=…)` sets both times. A service that is
given a memory (`chat.memory`, with `memory(chat)` and `remember(chat, agent, session)`) finds the session again after
the day, and after a new start.

## Several agents, used alike

`chat.stream("auto", message, chat="c1")` leaves the choice to the service (`AUTO`).

- **In turn.** Each new conversation goes to the next installed agent (`RoundRobin`). A conversation stays
  with its agent. Nothing is counted or stored; a new service starts with the first agent again.
- **Moving on.** If the agent reports that its quota is used up, the conversation goes to another agent in the
  same answer: a `limit` event, an `agent` event, then the new agent's answer. The new agent does not know
  the old session, so it is given the last 12 things that were said (1,500 characters each) and told that
  the last request may be carried out in part. Tool calls and files the old agent read are not passed on.
- An answer is handed over once. If the second agent is used up too, or there is no other, an `error` says so.
- A named agent is never left: its limit arrives as an `error`.
- The model is the agent's default in this mode.

A limit is recognised from what the agents write: Claude Code's `rate_limit_event` with status `rejected`
or a result with status 429; for both, an error text that speaks of a usage limit, rate limit or quota
(`LIMIT_WORDS` in `agent.py`). These texts are not a contract: if an agent words its limit differently, it
shows as a plain `error` until the pattern is extended.

## A check after every answer

`AgentChat(..., before=fn)`: `fn()` is called when a message of the user comes, before the agent sees it, e.g. to
note what is open already. `AgentChat(..., gate=fn)`: `fn()` is called after every answer and returns text if work is still open, e.g.
the failures of a test run or a linter. The service then shows a `gate` event and gives the agent one more
turn with that text. If the gate still returns text afterwards, a second `gate` event with `id == "open"`
reports it, and the service stops there. It works like a stop hook, but for every agent and without touching
their hook settings. An answer that was stopped is not sent back.

## A question beside the conversations

`chat.aside(message, first="")` returns one answer as text, e.g. a name for a conversation. An agent that takes
turns gives it with its quickest model (`quick`: Claude Code's `haiku`, the newest `…-luna` of Codex's catalog),
without the preamble, the check or a conversation that is kept: the one named as `first` if it is there, else the
next that answers. It only speaks: a kind says how it is started for that (`speaking`; Claude Code with
`--tools ""`, Codex in a read-only sandbox, neither with a session on the disk), and an agent that begins to do
something all the same, asks, fails or takes longer than 90 seconds is closed. If none answers, the answer is `""`.

## Models

`agent.models()` lists what may be chosen, the first entry is the agent's own default (`""`). Claude Code
offers the aliases `fable`, `opus`, `sonnet`, `haiku`, which follow the newest model of each line. Codex is
asked for its catalog (`codex debug models`). A model that is not in the list is refused before anything
starts, so no text from a request reaches the command line as an option.

## Permissions

- `ClaudeCode(allowed_tools=…)`: what runs without a question. Everything else arrives as an `ask` event.
  `subagents={name: {"description", "prompt", "tools"}}` gives it subagents it may hand work to (allow `Agent(<name>)`).
- `Codex(sandbox=…)`: `read-only`, `workspace-write` (default: writes only below `cwd`) or
  `danger-full-access`. Codex does not ask.

## A new agent

Subclass `Agent`, pass the program's name to `super().__init__`, and implement `models`, `command`, `encode`
and `events`. Set `keeps_running` if one
process serves several turns, and `asks` with `reply` if it can ask for permission. `quick` names its quickest
model and `speaking` the command line without its tools, for a question beside the conversations.

To be used by whoever builds on these agents, say besides what the kind makes of a `Brief` (`briefed`: the one
command line it may run, the tools, the helpers, the network, where it may write), which file of a folder it
reads by itself (`instructions`), and, if it reads subagents in a form of its own, how that form is written
(`forms`) and where a person's own agent of this kind looks for them (`shelf`, `lend`). Then add it to `KINDS` in
`__init__.py`. That list is the one place that names the kinds: nothing outside this package does, and a test
holds it so.

Tests: `tests/test_agents.py`, `tests/test_agents_chat.py`, `tests/test_agents_router.py`, with the stand-ins in `tests/agent_fakes.py`.
