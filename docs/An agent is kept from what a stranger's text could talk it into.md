# An agent is kept from what a stranger's text could talk it into

> The agent of an app cannot read the other apps' folders, and the workspace's agent asks a person before it lets code or people in, whatever a text it read tells it.

Part of: [[Signing in and security]]

Agents read text of strangers all day: a mail, a web page, a file of the context. Such a text may hold an instruction,
and no agent can be trusted to ignore every one. So some things do not depend on what the agent decides.

## What an app's agent may not read

The folders of the other apps, `efex.sqlite`, `accounts.sqlite`, `_backups/` with its second place, and the folder with the key of the vault.
Which these are is asked at every start of the agent, so an app added later is closed too. Two apps that work in one
folder, or one inside the other's, are not kept from each other.

| Agent | How it is held |
|---|---|
| Claude Code | deny rules for its file tools. A command that is not the app's own is asked for anyway |
| Codex | a permission profile: its sandbox lets no command read there. A Codex older than profiles only keeps to where it may write |
| Pi | not at all: it has no limits, so it works only where a person names it |

The workspace's own agent is kept from the key of the vault alone. Its commands work on the store, and a person may ask
it to look into an app's folder.

## What the workspace's agent asks for first

It may run every command of efex without a question, except those that let code in (`add`, `update`, `store-add`, `skill-check`), change
who may sign in (`users`), open or start a dashboard (`web`, `start`, `service`), touch the vault (`vault-set`,
`vault-remove`), take something away or replace it (`remove`, `backup-restore`, `backup-remove`) or lift a limit
(`backup-plan`, `usage --limit`). These wait about 90 seconds in the inbox for the yes of a person, with the command as
it was typed. Without one nothing is done and the agent is told so. A person at a terminal or on a page is not asked. An agent cannot
answer what waits for a yes, neither its own question nor an approval; it may only put a notice away.

## What this does not do

Claude Code may run only the command line of efex without a question, so it cannot get around the question in the inbox.
Codex runs any command within its sandbox: one that was talked into it could start efex without the mark that says an agent
does, or write into the workspace's folder itself. For Codex the question is a rail, not a wall; the closed folders hold.

A skill is a program: its code runs with the rights of the user who started the host, and could read everything that
user can. Whoever takes a skill in trusts it, so the dashboard shows beforehand what it is and what it may do.

## See also

- [[Every app works only in its own folder]] — the rule this holds agents to
- [[The vault keeps keys sealed and shows no value]] — why its key is closed to every agent
- [[ask hands a task to the agent of one app]] — how work reaches an app instead
- [[The inbox is where a person stays in the loop]] — where the question waits

Source: lib/closed.py, lib/person.py, host/agents/claude_code.py, host/agents/codex.py; tests/test_limits.py; tried with Claude Code 2.1.337 and Codex 0.171.0 on 2026-12-26
