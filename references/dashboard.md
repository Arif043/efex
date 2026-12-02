# The dashboard, its users, files and keys

For the agent of the workspace. Read when `AGENTS.md` of the folder you start in sends you here; that file holds the
rules that always apply and the exact command line. Every command explains itself: `<command> --help`.

## What the user asks

- **"Show me the files" / "where is that document":** the app Files in the dashboard shows what the apps keep
  as files, one place per app that has any (an app says so under `files` in its `app.json`). A file is shown
  there, never made or changed.
- **"Add a user" / "who may sign in":** the app Users in the dashboard, for an administrator, or
  `users add <name>`. Never type a password for the user and never ask for one in the chat.
- **Starting, stopping, moving the dashboard:** `README.md` of aios, "The service".

## The vault

Keys of providers and tokens lie sealed in the vault of the workspace. `vault` lists their names; no command shows
a value, and you never need one: what uses an entry, like the voice in a call, takes it itself. If something
needs a key that is not there, tell the user its name and that they put it in under Vault in the dashboard, or
with `vault-set <name>` in a terminal. Never ask for a key in the chat, and never write one into a note.

## What aios writes

- `aios.json` and the marked blocks of `AGENTS.md` are written by aios only. Never change them by hand.
- The subagents lie in the user's own folders (`~/.claude/agents`, `~/.codex/agents`): the host puts them there.
