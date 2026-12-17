# aios

aios composes skills into one workspace and serves it. A **root** is a folder that lists skills as apps: each
works only in its own subfolder and knows nothing of the others. What they share is the context of the root:
notes and files. aios is a program, not a skill: it holds no state, everything of a root lies in the root.

The documentation is a Zettelkasten in [docs/](docs/): one idea per note, linked by `[[Title]]`, entered from
[docs/aios.md](docs/aios.md). Open the folder as a vault in Obsidian, or check it with the context's own
`note-check`.

| In the root | What |
|---|---|
| `aios.json` | the apps: which skill, working in which folder, and for an app beside another of the same skill what it is called and what it is for. Written only by aios |
| `AGENTS.md` | for every agent that works in the root, the apps' agents too: the context (a marked block aios writes) and the business (written with the user by the workspace's agent). `CLAUDE.md` is a link to it |
| `_agent/` | the folder the workspace's agent starts in. Its `AGENTS.md` is read by that agent alone: its role (written by the host from `app.json`), the apps and the rules of working here (two marked blocks aios writes) |
| `aios.sqlite` | the inbox, the runs of automations, the agent's calls, the events that arrived, the sealed entries of the vault. Written only by aios |
| `accounts.sqlite` | who may sign in to the dashboard: hashes, nothing readable |
| `context/notes/` | the notes of the context: one Markdown file per note, in folders. Written through aios and by people |
| `context/notes/.git` | the past of the notes: one version for every change. Written only by aios; made the first time a note changes, if Git is on this computer |
| `context/files/` | the files of the context as they came: PDFs, pictures, tables, in folders. Kept without versions. Written through aios and by people |
| `_skills/<name>/` | the skills of the apps, one copy each, as they came from a folder, a ZIP or a Git repository. A root serves no skill that lies outside it. Written only by `add` and `update` |
| `<folder>/` per app | the working directory of that skill. Only that skill writes there. It holds a link `context` to `context/` of the root |

A root made by an older aios kept its notes in `wissensbasis/`. The first command run on it moves that folder, with
its past, to `context/notes/` and writes again what aios keeps in the root. If notes were written to
`context/notes/` in between, both are left as they are and `check` names it.

Root: `--root`, otherwise `$AIOS_DIR`, otherwise the current folder.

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
root by `aios.json`.


Both agents of the workspace are the same role with the same rules. Those rules are not in this file: they
stand in `_agent/AGENTS.md` of the root, which the agent always reads, and by topic in `references/`, each
read only when its topic comes up: [delegating.md](references/delegating.md),
[automations.md](references/automations.md), [calls.md](references/calls.md),
[dashboard.md](references/dashboard.md), [zettelkasten.md](references/zettelkasten.md) and
[review.md](references/review.md).

## Setting a workspace up

For a coding agent or a person. Every command explains itself: `python3 scripts/aios.py <command> --help`.

1. Ask where the workspace lies and for what business. Then `aios.py --root <folder> init --title "<name>"`.
2. Per skill: `aios.py --root <folder> add <skill> [<working directory>]`, the skill as a folder, a `.zip` file
   or the address of a Git repository. It is copied into `_skills/` of the root. A skill is an app only with a
   contract: `add` refuses one without `app.json`. Do not write one for a foreign skill without the user:
   it decides what that skill shows and what its pages may run ([host/README.md](host/README.md)).
3. Write the section "The business" in `AGENTS.md` with the user. That text is theirs: change
   it only with them. The three marked blocks are written by aios, never by hand.
4. An account per person: `aios.py --root <folder> users add <name>` (the first one is an administrator). The
   user types the password at the terminal: never ask for it in a chat and never pass it as an argument.
5. Keep it running: `aios.py --root <folder> service install`. The dashboard is at http://127.0.0.1:8400, and from
   the LAN at http://<address of this computer>:8400 (`--bind 127.0.0.1` for this computer alone).

## Commands

| Task | Command |
|---|---|
| Create a root | `init [--title …]` |
| Take a skill in as an app (a copy goes to `_skills/`) | `add <folder, .zip or Git address> [<working directory>] [--name …] [--look]`; `--look` only says as JSON what it brings |
| A new version of a skill that is here (its apps keep their folders) | `update <folder, .zip or Git address>` |
| A second app of the same skill, with an empty folder of its own | `clone <name> --title … --purpose … [--original-purpose …] [--setup '{…}']` |
| What an app is called and what it is for | `describe <name> [--title …] [--purpose …]` |
| Unhook an app (its data stays; its skill goes with the last app of it) | `remove <name>` |
| Write again what aios keeps in a root: its blocks of `AGENTS.md`, the context and the links to it | `link` |
| Name the workspace | `rename --title …` |
| Keep the dashboard running | `service install [--port 8400]`, `service status`, `service remove` |
| Serve the dashboard until the command ends | `web [--port 8400] [--open]` |
| Who may sign in | `users add <name> [--admin]`, `users list`, `users remove <name>` |
| What is there, how to hand over | `context` |
| Hand a task to an app | `ask <app> "<task>" [--agent auto\|claude\|codex\|pi]`, go on with `--talk <name>` |
| What is open in every app | `check`; `check <app>` for one app alone, `check context` for the context alone |
| What waits for the user | `inbox`, `answer <number> yes\|no [--prompt …]` |
| Automations | `automations`, `automation-add` (started by events of apps with `--on`, by the clock with `--cron "0 9 * * 1-5"`, or only by hand; `--agent` and `--model` name who does it), `automation-run <name>`, `automation-pause <name>`, `automation-resume <name>`, `automation-remove <name>`, `runs` |
| Calling the user | `call --reason … --text …` rings the dashboard like a phone, the agent speaks and the user answers by voice; `calls [--ring on\|off] [--quiet-from HH:MM --quiet-to HH:MM]` says when; `pushes` lists the devices that ring also with the dashboard closed (see "Calls on a closed phone") |
| The record | `log [--last N] [--app <name>] [--level warning\|error]` shows what the host saw of the apps that nobody would see otherwise: a command that broke, an event that was not taken, what a worker printed, a run that began and how it ended. In the dashboard it is the tile "Record", for administrators only |
| The vault | `vault` lists the names of what is kept sealed, `vault-set <name>` asks for a value and seals it, `vault-remove <name>` removes an entry nothing uses. No command shows a value. An app that names a secret in its contract (`secrets`) gets the entry `<app>.<secret>` in its variable at every call; `vault` names what apps need and the vault lacks. The key of the vault lies in the keychain (macOS) or in `~/.config/aios/keys` (`AIOS_KEYS` names another folder); needs `requirements.txt` |
| The agent's voice in a call | `voice --provider gemini --key <entry>` chooses the provider and the entry of the vault that holds its key; `voice --off` takes the voice away. Without one the browser reads aloud and this computer writes down what the user says |
| The notes of the context | `note-search`, `note-list`, `note-show`, `note-resolve`, `note-add`, `note-write`, `note-rename`, `note-move`, `note-remove`, `note-review`, `folder-add`, `folder-rename`, `folder-remove`. Every change is kept as a version, with who it was: `context/notes/` is a Git repository of its own, without a remote. `note-history <note>` lists a note's versions, `note-restore <note> --to <version>` puts it back to one, and `note-restore <note>` brings back a note that was removed |
| The files of the context | `file-list [--text …]`, `file-add --from <path> [--folder …] [--name …]` (copies; a name that is taken gets a number), `file-move <file> [--to <folder>] [--name …]`, `file-remove <file>`, `file-path <file>`. A file is named by its path below `context/files/`, e.g. `Verträge/Mietvertrag.pdf`, bare or as `--file=<name>`. Files keep no versions: a removed file is gone |

## Calls on a closed phone

A call rings in every open page of the dashboard. A device rings also while the dashboard is closed or the phone
sleeps once it is switched on there: Settings, Calls, "Ring this device". Its browser subscribes to pushes (Web
Push), and while a call rings the host sends it one every 10 seconds, and one more if nobody took it. A touch on
the notification opens the dashboard, where the call is taken.

- No server of your own and no account with Google or Apple: the browser names the address of its push service
  (Google for Chrome and Android, Apple for Safari, Mozilla, Microsoft), and the host posts to it, sealed so that
  only that browser reads it (RFC 8291) and signed with a key of the workspace (RFC 8292). The private half of
  that key lies in the vault, so pushes need `requirements.txt` as the vault does. The host posts to the push
  services of browsers only, never to another address.
- The phone needs to reach the host only when the call is taken, as for the dashboard on a phone at all: HTTPS or
  a VPN, see "As an app on a phone" below.
- iPhone and iPad: only for the dashboard added to the home screen (iOS 16.4 or later), switched on there.
- It is a notification, not a phone call: it sounds and vibrates with the device's own tone, and does not ring
  through "Do not disturb" unless the browser is allowed to.
- What did not arrive is in the record (`log`). A device whose browser gave up its subscription is taken out.

## Several apps of one skill

A skill holds no state, so it may work in more than one folder of a root: one app for companies and one for
private customers. In the dashboard a tile's menu (right mouse button, the menu key, or a long touch) offers
"Clone", "Name and purpose" and "Remove"; `clone` and `describe` do the same from a terminal.

- **Whoever has two of a kind says what each is for.** `clone` asks for the purpose of the new app and of the
  one it is cloned from. The sentence stands first in the table of `AGENTS.md` and in `context`: the agent of
  the workspace chooses by it. One app of a skill needs none.
- **The name and the folder are made from the title:** "Shop Wholesale" is the app `shop-wholesale`, working
  in `<root>/shop-wholesale`. No two apps share a name, a title or a folder.
- **The empty folder is set up by the skill.** A skill that needs more than an empty folder to begin says so in
  its `app.json`, and what to ask first:
  `"setup": {"run": ["init", "--kind={kind}"], "ask": {"kind": {"title": {"en": "Kind", "de": "Art"}, "choices": ["private", "business"]}}}`.
  aios runs it for a clone with the answers given (`--setup`, or the choices in the dashboard). Without `setup`
  the folder stays empty.
- **A running host follows.** An app that is added, cloned, updated or removed is there, or gone, without a new
  start: at once after a command of the dashboard, within a few seconds after one from a terminal.

## Skills in the root

Every skill a root uses lies in it, in `_skills/<name>/`: `add` copies it there from a folder, a ZIP or a Git
repository (`.git`, `__pycache__` and the like are left out), and the host serves no skill from anywhere else.
So a workspace is whole in its folder, and a change to the folder a skill came from reaches it only with
`update`.

- **In the dashboard** an administrator adds an app in Settings, Apps ("Add app …"), from a ZIP file or a Git
  address, and updates one with "Update" in its row. Nothing changes before the page has shown what the skill
  brings: its commands, the addresses anybody outside may call, the servers its pages talk to, a command that
  keeps running, the keys it needs. An app runs on this computer with the rights of the workspace. An update
  takes only a new version of that app's skill, and reaches every clone of it.
- **What is checked:** one `app.json`, at the top or in the one folder there; no path out of the ZIP, no link in
  it, and in no skill a link out of the skill; at most 1 GB and 50,000 files unpacked.
- **A root of an older aios** named skills anywhere on the computer. The first command run on it copies each into
  `_skills/` once (apps of one skill share one copy) and says so; the folders they came from stay as they are.
- **Python packages** a skill needs beyond the standard library are not installed: `"python"` in its contract is
  the host's interpreter.

## Notes in an app

An app's own texts may name notes of the context as `[[Title]]`, e.g. the description of a product.
aios hands every app, when it comes into the dashboard, the command that resolves such links:
`"onMounted": ["subscribe", "--notes={notes=}"]`. `{notes}` is a JSON list of the parts of
`aios.py --root <root> note-resolve`; the app runs it with its text on the input and gets
`{"notes": [{"title", "id", "content"}], "missing": [...], "left_out": [...]}`: the notes the text links to, read as
they are now, not the notes they link to in turn. The app gives them to its agent as knowledge, and imports
nothing of aios; outside a dashboard `{notes}` is empty and the links stay text. A link to a note that does not
exist belongs in the app's `check`.

On every page, the dashboard and each app opened alone, **Spotlight** finds notes by their words and apps and pages
by their name: ⌘K, Ctrl+K, or `/` where nothing is being typed. ↑ ↓ choose, ↩ opens, Esc closes. Opened while a
text field has the cursor, ↩ on a note writes the link `[[Title]]` into that field where the cursor was (⌘↩ opens the
note instead); ⇧↩ copies the link. Links are marked wherever they are written: in every field of every app, in the
notes and in the chat. What it finds is `lib/spotlight.py`; the element is the host's (`host/web/ui/spotlight.js`).

## The service

aios is meant to run all the time: automations react to events only while the host runs, and a conversation
with an app's agent stays open only inside it.

- `service install` starts the host now and at every sign-in to the computer, and again when it fell: macOS
  through launchd (`~/Library/LaunchAgents/com.aios-….plist`), Linux through systemd of the user
  (`~/.config/systemd/user/aios-….service`). One service per root.
- It runs as the user who installed it, because the agents need that user's sign-in to Claude Code and Codex,
  and with the `PATH` of the shell that installed it. Install it again after one of them moved.
- It is started with [uv](https://docs.astral.sh/uv/), which brings FastAPI, uvicorn and what
  the vault seals with (`requirements.txt`). What it prints goes to `aios.log` in the root.
- On Linux a service of the user ends when they sign out. `loginctl enable-linger <user>` keeps it.
- After a new version of aios: `service install` again. At every start the host writes its blocks of `AGENTS.md`
  and the subagents again, so a root follows the version of aios that serves it.
- Without the service, `web` serves until it is stopped:
  `uv run --python 3.14 --with-requirements requirements.txt python scripts/aios.py --root <root> web`.
  Without any host, `ask` still works from a terminal: it starts the app's agent itself, each `ask` on its own.

**Several people, or a server:** one account each, and a reverse proxy or a VPN in front
(`--public-name <name>` or `--bind <address>`, for `web` and for `service install`). Read
[host/README.md](host/README.md), "Signing in, and where a host may stand", before setting it up, and
tell the user that everyone who signs in shares the same data and the same agents. `host/deploy/` holds a
unit for systemd of the system and a Caddyfile.

**As an app on a phone:** the dashboard is a web app. Chrome or Edge: the install button in the address bar.
iPhone or iPad: Safari, Share, "Add to Home Screen". A browser offers this only on this computer (`localhost`)
or over HTTPS, and the app works only while the host runs and can be reached: nothing is kept on the device.

## The demo

`python3 demo/build.py --out <folder> [--app <skill> …]` writes the dashboard as a folder of static files, for a page that shows
aios: a made-up café (`demo/seed.py`) read with the host's views into `demo/data.json`, and a server in memory
(`web/demo/`) that the dashboard is handed instead of the browser's. Nothing a visitor does reaches a host or is
kept. Run it with the requirements (`uv run --with-requirements requirements.txt python demo/build.py …`): the
café's workspace needs `cryptography`. More: [docs/The demo runs the dashboard against a server in memory.md](docs/The%20demo%20runs%20the%20dashboard%20against%20a%20server%20in%20memory.md).

## The program

| Folder | What |
|---|---|
| `scripts/aios.py` | the command line. Python standard library only |
| `lib/` | the root, its apps, `AGENTS.md`, the context (notes: `note_*.py`, `notebook.py`; files: `context_files.py`, `file_commands.py`), handing over (`delegate.py`), inbox and automations, the service |
| `app.json` | the contract of the dashboard itself: its routes, the commands its pages may run, the instructions of the workspace's agent and the folder it starts in |
| `web/static/` | the dashboard: HTML, CSS and ES modules with Lit, no build |
| `demo/`, `web/demo/` | the demo of the dashboard: the café it shows, the build of its static folder, and the server in memory its pages are handed |
| `agents/` | the subagents of the workspace's agent, as Claude Code and as Codex read them |
| `references/`, `examples/` | what the workspace's agent reads: how the workspace is run, the rules of the Zettelkasten, the review |
| `host/` | the host: serves the dashboard and every app through its contract (`app.json`), keeps the accounts, runs the agents (`host/agents/`). It is part of aios; a skill carries none of it |

Tests: `python3 -m unittest discover -s tests` and `node --test tests/js/`.

aios may lie anywhere. A root names it by its path, in `AGENTS.md` and in the service: after moving aios run
`link` and `service install` for every root.
