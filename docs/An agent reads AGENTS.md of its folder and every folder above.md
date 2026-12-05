# An agent reads AGENTS.md of its folder and every folder above

> A coding agent reads `AGENTS.md` (Claude Code: `CLAUDE.md`, a link to it) of the folder it starts in and of every folder above, and the layout of a root is built on that rule.

Part of: [[The root]]

Claude Code, Codex and the other kinds of agent each read an instructions file of the folder they start in
by themselves, and also the files of the folders above. In a root, `AGENTS.md` holds the text and the files
the other kinds read (such as `CLAUDE.md`) are links to it, so every kind reads the same text. Codex finds the
root by `aios.json`.

Three choices of aios follow from this rule:

- **Every app works in a folder inside the root.** Its main agent starts in the app's folder and so reads
  `AGENTS.md` of the root first (the business and the knowledge base), then the one of its own folder, which
  the host writes from the app's contract, and its skill.
- **The workspace's agent has a folder of its own beside the apps.** It starts in `_agent/` and reads
  `AGENTS.md` of the root and of `_agent/`. The apps' agents never see the second file.
- **Nothing meant for one agent stands in the root's file.** What stands there reaches every agent below, so
  the root's `AGENTS.md` holds only what all of them share.

Who reads what:

| Who | Starts in | Reads |
|---|---|---|
| The workspace's agent, in the dashboard or in a terminal | `_agent/` | `AGENTS.md` of the root and of `_agent/` |
| The main agent of an app | the app's folder | `AGENTS.md` of the root, then of its own folder, and its skill |

## See also

- [[The workspace's agent starts in a folder of its own]] — the folder this rule asks for
- [[aios writes the marked blocks of AGENTS.md, the user writes the business]] — what the root's file holds
- [[Agents work on three levels]] — the agents that read these files

Source: README.md, "Who works with a root"; lib/agents_file.py (docstring); host/instructions.py (docstring)
