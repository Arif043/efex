# ask hands a task to the agent of one app

> `ask <app> "<task>"` gives the main agent of one app a task and prints its answer; inside a running host the conversation stays open for questions back.

Part of: [[Agents]]

The workspace's agent first runs `context` (the apps of the root and how to hand them a task), then `ask`:

    aios.py ask shop "Order 1042 of Reiner Winkler: he called today and wants it delivered by Friday."

- **The task stands alone.** The app's agent does not know the conversation it comes from. So every name, date and
  amount goes into the task, in full sentences, together with what it should answer with.
- **The answer is passed on in full.** The user is told what was written, what stayed open and what needs their
  permission.
- **`--agent auto|claude|codex|pi`** says which agent does it; the default is `auto`.

## Inside a running host, and without one

`ask` inside a running host goes through that host; otherwise it starts the app's agent itself. Inside a host the
conversation stays open after `ask`, and the last line of the answer names it. If the answer is a question, the
workspace's agent gets what is needed (from the user, or with another `ask` from the app that holds it) and goes on
with `ask <app> --talk <name> "…"`; the app's agent still knows everything that was said. A conversation nobody goes
on with closes by itself after a while. Without a running host every `ask` stands alone.

Either way the app's check runs after the answer, and the agent gets one round to fix what is open.

## Limits

- An app's agent that needs a permission asks in the inbox; the question waits there about 90 seconds, then the
  answer is no. A step that needs a permission nobody can give in `ask` is done in the app's own chat.
- A long task can outlast the time an agent's shell allows for one command. Then ask for less at once.

## See also

- [[A task across apps is split and handed on piece by piece]] — when one `ask` is not enough
- [[The inbox is where a person stays in the loop]] — where an app's agent's questions wait
- [[A check after every answer gives the agent one more turn]] — the round after the answer
- [[An agent that works for another is shown in that one's chat]] — how this looks in the dashboard

Source: references/delegating.md, "What the user asks", "The levels", "Limits"; `aios.py ask --help`; references/automations.md (90 seconds); lib/delegate.py
