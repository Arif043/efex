# The workspace's agent starts in a folder of its own

> The agent of the workspace starts in `_agent/` of the root, so that its own file of rules is read by it alone and by no app's agent.

Part of: [[The root]]

The agent of the workspace is the main agent one level above the apps. It knows every app, hands tasks to
their agents and keeps the knowledge base. It starts in `<root>/_agent/`, the folder named `chat.folder` in
aios's own `app.json`.

It is the same role wherever it runs:

- **in the dashboard:** the chat of the dashboard, started in `_agent/`;
- **in a terminal:** Claude Code or Codex opened in `_agent/` of the root.

Both read the same two files, `AGENTS.md` of the root and `AGENTS.md` of `_agent/`, so both have the same
rules.

`_agent/AGENTS.md` holds:

- at the top, the agent's role and instructions, written by the host from `app.json` (`chat.instructions`);
  they name the one command line the agent runs (`<python> scripts/aios.py --root <root>`) and tell it to
  start with `context`;
- the table of apps: name, title, what each is for and where it works (a marked block);
- the rules of working here (a marked block).

The detailed rules are not in that file but by topic in `references/` of aios (`delegating.md`,
`automations.md`, `calls.md`, `dashboard.md`, `zettelkasten.md`, `review.md`), each read only when its topic
comes up, so the agent starts with little.

No app can have a name that starts with `_`, so `_agent` never clashes with an app's folder.

## See also

- [[An agent reads AGENTS.md of its folder and every folder above]] — why it needs a folder of its own
- [[aios writes the marked blocks of AGENTS.md, the user writes the business]] — the blocks in its file
- [[Agents work on three levels]] — where this agent stands among the others
- [[The dashboard has two views and a dock]] — the chat in which it is reached

Source: README.md, table "In the root", "Who works with a root"; lib/agents_file.py; app.json, `chat`; web/static/js/dock.js
