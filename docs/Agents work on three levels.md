# Agents work on three levels

> The workspace's agent knows every app by one sentence, an app's agent knows its own skill, and subagents each do one part of a skill's work.

Part of: [[Agents]]

aios arranges the agents of a workspace in three levels, and each level knows only what it needs.

| Level | Who | Knows |
|---|---|---|
| Root | the agent of the workspace, in the dashboard or in a terminal opened in the root | every app by one sentence, and the business; it keeps the knowledge base |
| App | the main agent of a skill, started by `ask` or by the app's own chat | its `SKILL.md`, its working directory, and where the knowledge base is, to read it |
| Below | subagents that the skill itself defines | one part of the skill's work |

The agent of the workspace is one role whether it runs in the chat of the dashboard (started in `_agent/`) or as
Claude Code or Codex opened in `_agent/` of the root by hand. Both read the same two files, `AGENTS.md` of the root
and of `_agent/`, and follow the same rules. Those rules stand in `_agent/AGENTS.md`; the topics in `references/`
(delegating, automations, calls, dashboard, Zettelkasten, review) are read only when their topic comes up.

An app's main agent starts in the app's folder. It reads `AGENTS.md` of the root, then the one of its own folder,
which the host writes from the app's contract, and its skill.

What an app can do is said by its sentence in the table of `AGENTS.md`; its own agent knows the rest. That is why a
skill that names another skill counts as a defect: how apps work together is the user's to say, and if they want it
written down, it is written where and as they say, never into a skill.

## See also

- [[ask hands a task to the agent of one app]] — how the root level reaches the app level
- [[A skill brings its subagents as Markdown files]] — where the level below comes from
- [[An agent reads AGENTS.md of its folder and every folder above]] — why each level sits in a folder of its own
- [[The workspace's agent starts in a folder of its own]] — where the root level starts

Source: references/delegating.md, "The levels" and "What the user asks"; README.md, "Who works with a root"
