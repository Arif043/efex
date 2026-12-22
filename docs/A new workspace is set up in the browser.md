# A new workspace is set up in the browser

> `efex start` asks for a folder and opens the dashboard, which asks the rest: the first account, the name, and whether an agent can work here; what the business is, that agent asks in a talk.

Part of: [[The root]]

1. **The folder, at the terminal.** Asked only if `--root`, `EFEX_DIR` and the current folder name no root, and only
   of a person: a program without a terminal is never asked. A folder of efex itself is refused, one with other
   files in it is taken after a yes.
2. **The first account, by a link.** While nobody has an account, a start prints a link whose key stands after the
   `#`. Only with it the page makes an account, once: a host is reached from the whole network, and without a key
   anybody there could be quicker. `users add` at the terminal does the same.
3. **The name.** It replaces the folder's name in `efex.json` and in the heading of both `AGENTS.md`.
4. **The assistant.** Claude Code and Codex are shown as ready, not signed in or not installed, each with what to do.
   The kind of agent says so itself (`signed_in`); one that cannot tell counts as ready.
5. **The business, in a talk.** A button begins a conversation with the agent of the workspace, which asks one question
   at a time. No form: a café is asked other things than a law firm, and each question follows from the last answer. How
   the agent leads the talk stands in `references/onboarding.md`. It writes the section "The business" of
   `AGENTS.md`, which every agent reads, with `business --write` after the first answers and again later, so a talk that
   breaks off loses nothing; details become notes, and attached files go into the context. Whoever has no agent, or
   would rather write, does so by hand on the same page, which later stands under Settings.

Every step can wait. Till the business is written or somebody says it is done (`setup` in `efex.json`, `setup --done`), the app menu offers to
go on. A root from before has no such entry and is not asked.

## See also

- [[Setting up a workspace takes five steps]] — the same by commands, for a coding agent or a server
- [[The first account is an administrator and the last one stays]] — what the first account may do
- [[efex writes the marked blocks of AGENTS.md, the user writes the business]] — where the answers stand

Source: lib/where.py; lib/onboarding.py; references/onboarding.md; host/asgi_auth.py (`First`); web/static/js/setup.js
