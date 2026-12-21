# In auto mode a conversation moves on when an agent's quota is used up

> With `"auto"` as agent the service gives new conversations to the agents in turn and hands an answer once to another agent when the first one reports its quota is used up.

Part of: [[Agents]]

`chat.stream("auto", message, chat="c1")` leaves the choice of agent to the service.

## In turn

Each new conversation goes to the next installed agent (`RoundRobin`), and a conversation stays with its agent.
Nothing is counted or stored: a new service starts with the first agent again. In this mode the model is the
agent's default.

## Moving on

If the agent reports that its quota is used up, the conversation goes to another agent within the same answer: a
`limit` event (the label of the agent being left), an `agent` event, then the new agent's answer.

- The new agent does not know the old session. It is given the last 12 things that were said, 1,500 characters
  each, and told that the last request may have been carried out in part.
- Tool calls and files the old agent read are not passed on.
- An answer is handed over once. If the second agent is used up too, or there is no other, an `error` says so.
- A named agent is never left: its limit arrives as an `error`.

## How a limit is recognised

From what the agents write: Claude Code's `rate_limit_event` with status `rejected`, a result with status 429, or an
error text that speaks of a usage limit, rate limit or quota (`LIMIT_WORDS` in `agent.py`). These texts are no
contract: an agent that words its limit differently shows a plain `error` until the pattern is extended.

`auto` is also the default of `ask --agent` and of `automation-add --agent`.

## See also

- [[The agents kit talks to Claude Code, Codex and Pi alike]] — the service and its events
- [[ask hands a task to the agent of one app]] — where `--agent auto` is the default

Source: host/agents/README.md, "Several agents, used alike" and "Events"; `efex.py ask --help`, `efex.py automation-add --help`
