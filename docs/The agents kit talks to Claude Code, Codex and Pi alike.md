# The agents kit talks to Claude Code, Codex and Pi alike

> `host/agents/` starts Claude Code, Codex or Pi without a terminal and reads each of them into the same stream of events.

Part of: [[Agents]]

The folder `host/agents/` lets a program talk to coding agents: start them, pass messages, read what they do as a
stream of events, answer their questions and choose the model. It is Python 3.9+ with the standard library only and
depends on nothing around it, so it can be copied into another project.

    chat = AgentChat([ClaudeCode(allowed_tools=("Read", "Glob")), Codex()], Pool(), cwd=Path.cwd(), ...)
    for event in chat.stream("claude", "What is in this folder?", chat="c1", model="sonnet"): ...

## One set of events

Every agent is read into the same kinds: `fresh` (a conversation without memory starts), `text`, `tool` (what the
agent runs), `ask` (it wants permission, answered with `chat.answer`), `error`, `gate` (the check found open work)
and `done`. Every answer begins with `agent`, the name of who gives it.

## Conversations

`chat` names a conversation, and the service keeps it: Claude Code as a running process, Codex by its session id.
Idling longer than the pool allows (15 minutes) ends the process, not the conversation: the next message starts one
under the kept session id, as after `chat.stop` in the middle of an answer, a crashed process or another `model`.
A new session begins after `chat.end`, when nobody went on with the chat for a day, or with a new service that has no
memory of it ([[Kept chats go on without a reader]]).

## Models and permissions

- `agent.models()` lists what may be chosen; the first entry, `""`, is the agent's own default. Claude Code offers
  `fable`, `opus`, `sonnet` and `haiku`; Codex is asked for its catalog. A model not in the list is refused before
  anything starts.
- `ClaudeCode(allowed_tools=…)` says what runs without a question; everything else arrives as an `ask` event.
- `Codex(sandbox=…)` is `read-only`, `workspace-write` (the default, writing only below `cwd`) or
  `danger-full-access`. Codex does not ask.
- Pi has no sandbox and asks nothing. It therefore takes no turn when the choice is left open and is used only where
  it is named.

A new kind subclasses `Agent` and is added to `KINDS` in `__init__.py`, the one place that names the kinds.

## See also

- [[In auto mode a conversation moves on when an agent's quota is used up]] — the service choosing the agent
- [[A check after every answer gives the agent one more turn]] — the `gate` event
- [[Every app has the same chat in its page]] — the page side of this service

Source: host/agents/README.md, introduction, "Parts", "Events", "Conversations", "Models", "Permissions", "A new agent"
