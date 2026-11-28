# agentkit

Talk to coding agents from a program: start Claude Code or Codex without a terminal, pass messages, read
what they do as a stream of events, answer their questions, choose the model. Python 3.9+, standard library
only. The folder depends on nothing around it: copy it into another project.

```python
from pathlib import Path
from agentkit import AgentChat, ClaudeCode, Codex, Pool

chat = AgentChat([ClaudeCode(allowed_tools=("Read", "Glob")), Codex()], Pool(), cwd=Path.cwd(),
                 preamble=lambda: "You help with this repository.\n\n")
for event in chat.stream("claude", "What is in this folder?", chat="c1", model="sonnet"):
    print(event.kind, event.text)
```

## Parts

| File | What it holds |
|---|---|
| `agent.py` | `Agent`, the contract every agent fulfils: a program on the PATH that writes one event per line; `Model` |
| `claude_code.py`, `codex.py` | the two adapters |
| `events.py` | `Event` and its kinds, `AgentError` |
| `live.py` | `Running` (one process), `Conversation`, `Pool` (kept conversations, closed when idle) |
| `router.py` | `RoundRobin` and `AUTO`: the agents in turn, and the text for a hand-over |
| `chat.py` | `AgentChat`, the service a frontend or a script talks to |

## Events

Every agent is read into the same events: `fresh` (a conversation without memory starts), `text`, `tool`
(what the agent runs), `ask` (it wants permission; answer with `chat.answer(chat, event.id, allow)`), `error`,
`gate` (the check after an answer found open work), `done`. `session` stays inside the service. With
`"auto"` as agent two more arrive: `agent` (the name of who answers from here on) and `limit` (the label of
an agent that is being left because its quota is used up).

## Conversations

`chat` names a conversation. The service keeps it: Claude Code as a running process, Codex by its session id.

| Event | Next message |
|---|---|
| idle longer than the pool allows (15 minutes), `chat.end(chat)`, a new service | new session |
| `chat.stop(chat)` in the middle of an answer, a crashed process, another `model` | same session |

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

`AgentChat(..., gate=fn)`: `fn()` is called after every answer and returns text if work is still open, e.g.
the failures of a test run or a linter. The service then shows a `gate` event and gives the agent one more
turn with that text. If the gate still returns text afterwards, a second `gate` event with `id == "open"`
reports it, and the service stops there. It works like a stop hook, but for every agent and without touching
their hook settings. An answer that was stopped is not sent back.

## Models

`agent.models()` lists what may be chosen, the first entry is the agent's own default (`""`). Claude Code
offers the aliases `fable`, `opus`, `sonnet`, `haiku`, which follow the newest model of each line. Codex is
asked for its catalog (`codex debug models`). A model that is not in the list is refused before anything
starts, so no text from a request reaches the command line as an option.

## Permissions

- `ClaudeCode(allowed_tools=…)`: what runs without a question. Everything else arrives as an `ask` event.
- `Codex(sandbox=…)`: `read-only`, `workspace-write` (default: writes only below `cwd`) or
  `danger-full-access`. Codex does not ask.

## A new agent

Subclass `Agent`, pass the program's name to `super().__init__`, and implement `models`, `command`, `encode`
and `events`. Set `keeps_running` if one
process serves several turns, and `asks` with `reply` if it can ask for permission. Nothing else changes.

Tests: `tests/test_agentkit.py`, `tests/test_agentkit_chat.py`, `tests/test_agentkit_router.py`, with the stand-ins in `tests/agent_fakes.py`.
