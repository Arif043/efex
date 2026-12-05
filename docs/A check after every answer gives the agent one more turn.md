# A check after every answer gives the agent one more turn

> If a check after an answer still finds open work, the agent is given one more turn with that text, and a second finding is only reported.

Part of: [[Agents]]

`AgentChat(..., gate=fn)` calls `fn()` after every answer. It returns text if work is still open, for example the
failures of a test run or a linter. The service then shows a `gate` event and gives the agent one more turn with
that text. If the gate still returns text after that turn, a second `gate` event with `id == "open"` reports it,
and the service stops there. An answer that was stopped is not sent back.

It works like a stop hook, but for every kind of agent and without touching their hook settings.

`AgentChat(..., before=fn)` is the counterpart at the start: `fn()` is called when a message of the user arrives,
before the agent sees it, for example to note what is open already.

## In the host and in aios

The host runs the app's `check` after each answer of the agent, and open work goes back to the agent once. `ask`
does the same: inside a running host or not, it runs the app's check after the answer and gives the agent one round
to fix what is open.

From the command line, `check` runs every app's own check and that of the knowledge base; `check <app>` looks at
one app alone (`wissensbasis` for the knowledge base). It exits with code 1 if anything is open.

## See also

- [[The agents kit talks to Claude Code, Codex and Pi alike]] — the `gate` event among the others
- [[ask hands a task to the agent of one app]] — where the check follows a delegated task

Source: host/agents/README.md, "A check after every answer"; host/README.md, "What the host adds to every app"; references/delegating.md; `aios.py check --help`
