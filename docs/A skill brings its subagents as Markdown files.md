# A skill brings its subagents as Markdown files

> A skill defines each subagent as one Markdown file in the folder `chat.subagents` names, and every kind of agent makes of it what it can.

Part of: [[Agents]]

Subagents are the level below an app's main agent. A skill brings them itself, in the folder that `chat.subagents`
of its contract names. Each is one Markdown file: a head with `name`, `description`, `tools` and optionally
`model`, `effort`, `maxTurns`, then what the subagent is told. The host knows this definition and nothing more
(`subagents.py`).

## Each kind takes them its own way

The host says once what an app's agent may do, as a brief (`Brief` in `agents/agent.py`: the one command line, the
tools, the helpers, the network, where it may write). How a kind of agent takes a subagent is its own matter:

- **Claude Code** is handed the definitions with every start and may use exactly these (`Agent(<name>)`).
- **Codex** reads a role: a `.toml` beside each file, its name with underscores, named to it as a setting of that
  start.

A kind that needs such a form writes it from the Markdown with `python3 -m host.forms agents`. The forms are
committed and never changed by hand.

## Also for agents started by hand

Whenever an app is mounted, a served host puts every subagent of its apps where the user's own agents find them:
`~/.claude/agents/<name>.md` (a link to the skill's file) and `~/.codex/agents/<name>.toml` (a copy). An agent a
person starts in any folder has the same helpers. A file somebody else wrote under such a name is left alone.

A skill's text should not rely on a subagent being there: it says what to do where none can be started.

## See also

- [[Agents work on three levels]] — where subagents stand
- [[The agents kit talks to Claude Code, Codex and Pi alike]] — the kinds that read these definitions
- [[app.json is the contract between a skill and a host]] — where `chat.subagents` is set

Source: host/README.md, "Subagents: who an app's agent hands work to"; host/agents/README.md, "Permissions" and "A new agent"
