# efex

[![Tests](https://github.com/Arif043/efex/actions/workflows/tests.yml/badge.svg)](https://github.com/Arif043/efex/actions/workflows/tests.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

**An AI assistant that actually does the work of your business: in your own apps, with your own knowledge, and
only as far as you let it.**

![The efex dashboard of a café: tiles for customers, tasks, documents, inbox and more, the assistant below](assets/dashboard.webp)

efex is a workspace that runs on your own computer or server. Your business apps (customers, a task board, a
document library, whatever you add) sit side by side as tiles, and they share one context: notes and files
about your business. You tell the assistant what to do, in a chat or by voice, and it hands the task to the
app that does it, using Claude Code or Codex.

- **It acts instead of only answering.** The agents work in the apps themselves: they create the customer,
  move the card, file the document.
- **It knows your business.** Prices, processes, contacts, contracts: what you write down once, every app and
  the assistant can read.
- **You keep the last word.** Automations run on a schedule or on an event, and whatever needs your approval
  waits in the inbox. Every step lands in a record.
- **Your data stays with you.** Everything of a workspace is a folder of plain files and SQLite on your machine.
  Keys and passwords are sealed in a vault that never shows a value.

A demo with a made-up café runs in the browser at [arif-it.de/efex](https://arif-it.de/efex).

## Quick start

You need Python 3.11 or newer, [uv](https://docs.astral.sh/uv/) (or pip), and for the assistant
[Claude Code](https://code.claude.com/docs) or [Codex](https://github.com/openai/codex),
signed in with your own account.

```bash
git clone --branch v0.1.0 https://github.com/Arif043/efex.git && cd efex
alias efex='uv run --with-requirements requirements.txt python scripts/efex.py'
```

Then, as a second input, because a shell knows the new name `efex` only from the next one on:

```bash
efex start
```

It asks in which folder your workspace is to lie and opens the browser, where you make your account, see whether
Claude Code or Codex is ready, and let it ask you about your business. The first start also fetches the model for
dictation in the chat (574 MB, once). The same command opens the workspace again
later; `efex --root <folder> start` does so without asking for the folder.

This installs the newest [release](https://github.com/Arif043/efex/releases). The alias holds in this folder and
this terminal; `efex --version` says which efex it is, and `efex updates`
or Settings, About efex, whether a newer one is out.

**A newer version:** what changed stands in [CHANGELOG.md](CHANGELOG.md). Stop the dashboard and copy the workspace's
folder first, because a workspace a newer efex has brought up to date does not go back. Then, in the folder of
efex, with the number of the release you want:

```bash
git fetch --tags && git checkout <tag>
efex --root ~/workspace link
```

Start the dashboard again, or run `service install` again if it runs as a service.

efex brings its own pages: the assistant, the inbox, the context with notes and files, automations, the Skill Store,
the vault, backups, the accounts, the record and an activity monitor for what the apps keep running. Business apps are **skills**: a folder with a `SKILL.md` for the agent and an
`app.json` that says what the app shows and which commands its pages may run. Take one in with
`efex --root ~/workspace add <folder, .zip or Git address>`. `efex new-skill "Reading list"` writes a small one that
runs, to be changed into your own; what each field of `app.json` means stands in [host/README.md](host/README.md). To keep the dashboard running in the background, use `service install`.

Everyone who signs in to a workspace shares its data and its agents. Before you open it beyond your own
computer, read [Where a host stands decides what must be in front of it](docs/Where%20a%20host%20stands%20decides%20what%20must%20be%20in%20front%20of%20it.md).

## How it works

efex composes skills into one workspace and serves it. A **root** is a folder that lists skills as apps: each
works only in its own subfolder and knows nothing of the others. What they share is the context of the root:
notes and files. efex is a program, not a skill: it holds no state, everything of a root lies in the root.

The documentation is a Zettelkasten in [docs/](docs/): one idea per note, linked by `[[Title]]`, entered from
[docs/efex.md](docs/efex.md). Open the folder as a vault in Obsidian, or check it with the context's own
`note-check`. This file is the way in; the details stand in the notes it links to.

| In the root | What |
|---|---|
| `efex.json` | the apps: which skill, working in which folder, and for an app beside another of the same skill what it is called and what it is for. Written only by efex |
| `AGENTS.md` | for every agent that works in the root, the apps' agents too: the context (a marked block efex writes) and the business (written with the user by the workspace's agent). `CLAUDE.md` is a link to it |
| `_agent/` | the folder the workspace's agent starts in. Its `AGENTS.md` is read by that agent alone: its role (written by the host from `app.json`), the apps and the rules of working here (two marked blocks efex writes) |
| `efex.sqlite` | the inbox, the runs of automations, what the agents used up, the agent's calls, the events that arrived, the sealed entries of the vault. Written only by efex |
| `accounts.sqlite` | who may sign in to the dashboard: hashes, nothing readable |
| `context/notes/` | the notes of the context: one Markdown file per note, in folders, every change kept as a Git version. Written through efex and by people |
| `context/files/` | the files of the context as they came: PDFs, pictures, tables, in folders. Kept without versions. Written through efex and by people |
| `_backups/<id>/` | the backups: a copy of every app's data, each written by the app itself, and of what efex keeps (context, `efex.sqlite`, accounts, `efex.json`, `AGENTS.md`). Made by `backup` |
| `_skills/<name>/` | the skills of the apps, one copy each, as they came from a folder, a ZIP or a Git repository. Written only by `add` and `update` |
| `<folder>/` per app | the working directory of that skill. Only that skill writes there. It holds a link `context` to `context/` of the root |

Root: `--root`, otherwise `$EFEX_DIR`, otherwise the current folder; if that is no root, a person at a terminal is
asked. A root of an older efex (notes in
`wissensbasis/`, skills outside the root) is brought up to date by the first command run on it.

## Who works with a root

| Who | How | Reads |
|---|---|---|
| The agent of the workspace, in the dashboard | the chat of the dashboard, started in `_agent/` | `AGENTS.md` of the root and of `_agent/` |
| The agent of the workspace, in a terminal | Claude Code or Codex opened in `_agent/` of the root | the same two files |
| The main agent of an app | started by `ask` or by the app's own chat, in the app's folder | `AGENTS.md` of the root, then the one of its own folder, which the host writes from the app's contract, and its skill |
| A person | the dashboard, or an editor in `context/` | |

An agent reads the `AGENTS.md` (Claude Code: `CLAUDE.md`, a link to it) of the folder it starts in and of every
folder above. That is why every app works in a folder inside the root, why the workspace's agent has a folder of
its own beside the apps, and why nothing that is meant for one agent stands in the root's file. Codex finds the
root by `efex.json`.

Both agents of the workspace are the same role with the same rules. Those rules stand in `_agent/AGENTS.md` of
the root, which the agent always reads, and by topic in `references/`, each read only when its topic comes up:
[delegating.md](references/delegating.md), [automations.md](references/automations.md),
[calls.md](references/calls.md), [dashboard.md](references/dashboard.md),
[zettelkasten.md](references/zettelkasten.md) and [review.md](references/review.md).

## Setting a workspace up

A person starts with `efex start`, which asks for all of this
([A new workspace is set up in the browser](docs/A%20new%20workspace%20is%20set%20up%20in%20the%20browser.md)). The
same step by step, for a coding agent or a server. Every command explains itself: `python3 scripts/efex.py <command> --help`.

1. Ask where the workspace lies and for what business. Then `efex.py --root <folder> init --title "<name>"`.
2. Per skill: `efex.py --root <folder> add <skill> [<working directory>]`, the skill as a folder, a `.zip` file
   or the address of a Git repository. A skill is an app only with a contract: `add` refuses one without
   `app.json`. Do not write one for a foreign skill without the user: it decides what that skill shows and what
   its pages may run ([host/README.md](host/README.md)).
3. Write the section "The business" in `AGENTS.md` with the user, by hand or with `business --write`. That text is
   theirs: change it only with them. The three marked blocks are written by efex, never by hand.
4. An account per person: `efex.py --root <folder> users add <name>` (the first one is an administrator). The
   user types the password at the terminal: never ask for it in a chat and never pass it as an argument.
5. Keep it running: `efex.py --root <folder> service install`. The dashboard is at http://127.0.0.1:8400, and from
   the LAN at http://<address of this computer>:8400 (`--bind 127.0.0.1` for this computer alone).

**Several people, or a server:** everyone who signs in shares the same data and the same agents; tell the user
so. Put a reverse proxy or a VPN in front and read
[Where a host stands decides what must be in front of it](docs/Where%20a%20host%20stands%20decides%20what%20must%20be%20in%20front%20of%20it.md)
first. `host/deploy/` holds a unit for systemd of the system and a Caddyfile.

## Commands

| Task | Command |
|---|---|
| Begin: open a workspace, and make it if there is none | `start [--port 8400] [--no-open]` |
| What a new workspace still needs, what its business is | `setup [--done]`, `business [--write]` |
| Create a root, name it | `init [--title …]`, `rename --title …` |
| Take a skill in as an app, or a new version of it | `add <folder, .zip or Git address> [<working directory>] [--name …] [--look]`, `update <…>` |
| A second app of the same skill | `clone <name> --title … --purpose … [--original-purpose …] [--setup '{…}']` |
| What an app is called and what it is for | `describe <name> [--title …] [--purpose …]` |
| Unhook an app (its data stays) | `remove <name>` |
| The Skill Store: the apps efex offers | `store`, `store-add <name>` |
| Write again what efex keeps in a root | `link` |
| Keep the dashboard running, or serve it until the command ends | `service install [--port 8400]`, `service status`, `service remove`; `web [--port 8400] [--open]` |
| Who may sign in | `users add <name> [--admin]`, `users list`, `users remove <name>` |
| What is there, how to hand over | `context` |
| Hand a task to an app | `ask <app> "<task>" [--agent auto\|claude\|codex\|pi]`, go on with `--talk <name>` |
| What is open in every app | `check`, `check <app>`, `check context` |
| What waits for the user | `inbox`, `answer <number> yes\|no [--prompt …]` |
| Automations | `automations`, `automation-add` (`--on` an event, `--cron "0 9 * * 1-5"`, or by hand), `automation-run`, `automation-pause`, `automation-resume`, `automation-remove`, `runs` |
| Calling the user | `call --reason … --text …`, `calls [--ring on\|off] [--quiet-from HH:MM --quiet-to HH:MM]`, `pushes`, `voice --provider gemini --key <entry>` / `voice --off` |
| The record of what nobody else sees | `log [--last N] [--app <name>] [--level warning\|error]` |
| The vault (no command shows a value) | `vault`, `vault-set <name>`, `vault-remove <name>` |
| Which efex this is and whether a newer one is out | `--version`, `updates` |
| What a workspace lacks and how to put it right | `doctor [--port 8400] [--json]` |
| Write a skill, try one out | `new-skill "<title>" [--name …] [--description …] [--to <folder>]`, `skill-check <folder, .zip or Git address>` |
| Backups of the apps' data and the workspace's own | `backup [app]`, `backups`, `backup-restore <id> [app]`, `backup-restore <id> --workspace`, `backup-remove <id>`, by itself and to a second disk: `backup-plan` |
| [Finding connections and checking notes](docs/The%20context%20agent%20compares%20evidence%20before%20editing.md) | `note-similar`, `note-related`, `note-duplicates`, `note-health`, `note-sources`, `note-impact`, `note-audit`, `note-check`, `note-rule` |
| The notes of the context | `note-search`, `note-list`, `note-show`, `note-resolve`, `note-add`, `note-write`, `note-rename`, `note-move`, `note-remove`, `note-review`, `note-history`, `note-restore`, `folder-add`, `folder-rename`, `folder-remove` |
| The files of the context | `file-list [--text …]`, `file-add --from <path> [--folder …] [--name …]`, `file-move`, `file-remove`, `file-path` |

## More, by topic

| Topic | In short | Note |
|---|---|---|
| Skills in the root | every skill is a copy in `_skills/`, looked at and checked before it comes in; an app runs with the rights of the workspace | [A root keeps the skills of its apps in _skills](docs/A%20root%20keeps%20the%20skills%20of%20its%20apps%20in%20_skills.md) |
| Several apps of one skill | `clone` and `describe`; two of a kind each say what they are for | [One skill can run as several apps…](docs/One%20skill%20can%20run%20as%20several%20apps%20that%20each%20say%20what%20they%20are%20for.md) |
| The service | launchd or systemd of the user, as the user who installed it; on Linux `loginctl enable-linger <user>` keeps it after sign-out; install again after a new version of efex | [The service keeps the host running](docs/The%20service%20keeps%20the%20host%20running.md) |
| Calls | the dashboard rings like a phone; a switched-on device rings by Web Push also with the dashboard closed | [A call rings the dashboard like a phone](docs/A%20call%20rings%20the%20dashboard%20like%20a%20phone.md), [… on a closed phone through Web Push](docs/A%20call%20rings%20on%20a%20closed%20phone%20through%20Web%20Push.md) |
| The vault | keys sealed in `efex.sqlite`, its key in the keychain or `~/.config/efex/keys`; needs `requirements.txt` | [The vault keeps keys sealed and shows no value](docs/The%20vault%20keeps%20keys%20sealed%20and%20shows%20no%20value.md) |
| Notes in an app | an app's text names notes as `[[Title]]` and reads them as they are now | [An app resolves the links to notes in its own texts](docs/An%20app%20resolves%20the%20links%20to%20notes%20in%20its%20own%20texts.md) |
| Spotlight | ⌘K, Ctrl+K or `/` finds notes, apps and pages on every page, and writes a link into the field that has the cursor | [Spotlight finds what the workspace holds on every page](docs/Spotlight%20finds%20what%20the%20workspace%20holds%20on%20every%20page.md) |
| Addresses | every place of the dashboard is a path that can be shared and reloaded; Back never leaves an app | [Every place of the dashboard is a path with a way back](docs/Every%20place%20of%20the%20dashboard%20is%20a%20path%20with%20a%20way%20back.md) |
| On a phone | an installable web app, only on `localhost` or over HTTPS, and only while the host can be reached | [The dashboard can be installed as an app on a phone](docs/The%20dashboard%20can%20be%20installed%20as%20an%20app%20on%20a%20phone.md) |
| The demo | `demo/build.py` writes the dashboard as static files with a made-up café; nothing a visitor does is kept | [The demo runs the dashboard against a server in memory](docs/The%20demo%20runs%20the%20dashboard%20against%20a%20server%20in%20memory.md) |

## The program

| Folder | What |
|---|---|
| `scripts/efex.py` | the command line. Python standard library only |
| `lib/` | the root, its apps, `AGENTS.md`, the context (notes: `note_*.py`, `notebook.py`; files: `context_files.py`, `file_commands.py`), handing over (`delegate.py`), inbox and automations, the service |
| `app.json` | the contract of the dashboard itself: its routes, the commands its pages may run, the instructions of the workspace's agent and the folder it starts in |
| `web/static/` | the dashboard: HTML, CSS and ES modules with Lit, no build |
| `demo/`, `web/demo/` | the demo of the dashboard: the café it shows, the build of its static folder, and the server in memory its pages are handed |
| `agents/` | the subagents of the workspace's agent, as Claude Code and as Codex read them |
| `references/`, `examples/` | what the workspace's agent reads: how the workspace is run, the rules of the Zettelkasten, the review |
| `host/` | the host: serves the dashboard and every app through its contract (`app.json`), keeps the accounts, runs the agents (`host/agents/`). It is part of efex; a skill carries none of it |

Tests: `python3 -m unittest discover -s tests` and `node --test tests/js/`. How to take part stands in
[CONTRIBUTING.md](CONTRIBUTING.md), what changed in [CHANGELOG.md](CHANGELOG.md), how to report a security issue in [SECURITY.md](SECURITY.md).

efex may lie anywhere. A root names it by its path, in `AGENTS.md` and in the service: after moving efex run
`link` and `service install` for every root.

## License

efex is free software under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`): it may be
used, changed and passed on, and whoever offers a changed efex to others over a network must offer them its
source as well. Third-party code keeps its own license: Lit and @lit/localize (BSD-3-Clause) and the Lucide icons (ISC) in
`host/agents/web/vendor/`.
