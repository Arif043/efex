---
name: aios
description: Composes skills into one workspace, an "AI operating system" - a root folder that lists skills as apps, each working in its own subfolder, with an AGENTS.md that connects them, a dashboard that shows every app, and an agent one level above the apps that hands tasks to their own agents. Use this skill whenever several skills are to work together in one folder or a workspace is to be set up, extended or run - "set up a workspace", "add the CRM to the workspace", "hook this skill in", "which apps are there", "open the dashboard", "start the workspace", "hand this to the CRM", "what is open across all apps" - and the same in German: "richte einen Arbeitsbereich ein", "KI-Betriebssystem", "häng den Skill ein", "welche Apps gibt es", "starte das Dashboard", "gib das ans CRM weiter", "was ist überall offen". Also inside a folder that holds an aios.json. Not for the work inside one app: that is the app's own skill.
---

# aios

A root is a folder that composes skills. Each skill is an app: it works only in its own subfolder and knows
nothing of the others. This skill holds no state; everything of a root lies in the root.

| In the root | What |
|---|---|
| `aios.json` | the apps: which skill, working in which folder. Written only by the script |
| `AGENTS.md` | for every agent: the apps (a table the script writes), the business, the flows between apps (written by the user or with them) |
| `CLAUDE.md` | points to `AGENTS.md` |
| `aios.sqlite` | the inbox, the runs of automations, the events that arrived. Written only by the script and the server |
| `<folder>/` per app | the working directory of that skill. Only that skill writes there |

Root: `--root`, otherwise `$AIOS_DIR`, otherwise the current folder.

## Rules that always apply

1. **Script only.** `aios.json` and the table in `AGENTS.md` are changed only through
   `python3 scripts/aios.py`. Every command explains itself: `aios.py <command> --help`.
2. **Never work inside an app.** A task that belongs to an app goes to that app's own agent with `ask`. Do
   not call an app's command line, do not edit files in its folder. Its agent knows its rules and its check.
3. **A task for `ask` stands on its own.** The app's agent does not know this conversation. Put every name,
   date and amount into the task, in full sentences. Say what it should answer with.
4. **What connects apps stands in `AGENTS.md`.** A flow between apps is written there, never into a skill.
   A skill that names another skill is a defect.
5. **The user's text in `AGENTS.md` is theirs.** Change the business and the flows only with them. The
   table between the two marks is the script's.
6. **A skill is an app only with a contract.** `add` refuses a folder without `app.json`. Do not write one
   for a foreign skill without the user: it decides what that skill shows and what its pages may run
   ([hostkit/README.md](hostkit/README.md)).

## Commands

| Task | Command |
|---|---|
| Create a root | `init [--title …]` |
| Hook a skill in | `add <skill folder> <working directory> [--name …]` |
| Unhook an app (its data stays) | `remove <name>` |
| Name the workspace | `rename --title …` |
| What is there, how to hand over | `context` |
| Hand a task to an app | `ask <app> "<task>" [--agent auto\|claude\|codex]` |
| Go on with that conversation | `ask <app> --talk <name> "<answer or next step>"`, the name stands under the answer |
| What is open in every app | `check` |
| Dashboard with every app | `web [--port 8400] [--open]` |
| What waits for the user | `inbox`, `answer <number> yes\|no [--prompt …]` |
| Automations and the events apps declare | `automations` |
| Make or remove an automation | `automation-add --on <app>:<event> --prompt … --mode confirm\|auto [--when …] [--name …]`, `automation-remove <name>` |
| What automations did | `runs` |

## Typical requests

- **"Set up a workspace":** ask where and for what business, `init`, then `add` per skill. Afterwards write
  the section "The business" in `AGENTS.md` with the user.
- **A task for one app:** `context`, then `ask`. Give the user the app's answer in its real extent: what
  was written, what stayed open, what needs their permission.
- **A task across apps:** split it, `ask` each app in the order the flow in `AGENTS.md` names, hand the
  result of one to the next inside the task text. Without a written flow, show the user the split first.
- **"What is open?":** `check`. It runs every app's own check.
- **"Start the dashboard":** `web`, started as `uv run --python 3.14 --with-requirements hostkit/requirements.txt python scripts/aios.py --root <root> web`
  (the server needs FastAPI and uvicorn). People sign in with an account: add one first with `users add <name>`
  (the user types the password at the terminal: never ask for it in the chat and never pass it as an
  argument). The page has two views
  and a dock to switch (inside an app it is out of sight and comes up when the pointer meets the bottom edge): the app menu, tiles like on a phone with every app, the inbox and the settings, and
  the chat with the agent of the root. An app opens in its own design.
- **An app's agent asks back.** Inside a running host a conversation stays open after `ask`: the last line of
  the answer names it. If the answer is a question, get what it needs (from the user, or with `ask` from the app
  that holds it) and answer with `ask <app> --talk <name> "…"`. The app's agent still knows everything said. A
  conversation nobody goes on with closes by itself after a while. Without a running host every `ask` stands alone.
- **"Work through the board" / "the agent should take the cards":** with the skill kanban hooked in, one
  automation hands every ready card to the agent: `automation-add --on kanban:card.ready --queue …`. The whole
  command stands in the kanban skill, `references/agent.md`. `--queue` lets events that arrive while the agent
  works wait and follow one at a time; without it they start nothing.
- **"Show me the files" / "where is that document":** the app Files in the dashboard shows what the apps keep as
  files, one place per app that has any (an app says so under `files` in its `app.json`). A file is a document
  someone put into an app; it is shown there, never made or changed. Texts an app works with lie in its database.
- **"Install it" / "as an app on my phone":** the dashboard is a web app. In Chrome or Edge: the install button
  in the address bar. On an iPhone or iPad: Safari, Share, "Add to Home Screen". It then opens in a window of
  its own. A browser offers this only on this computer (`localhost`) or over HTTPS, and the app works only
  while the host runs and can be reached: nothing is kept on the device.
- **"Add a user" / "who may sign in":** the app Users in the dashboard, for an administrator (the first account
  is one), or `users add <name> [--admin]`, `users list`, `users remove <name>`. Everyone changes their own
  password in that app. Never type a password for the user and never ask for one in the chat.
- **"Several people should use it" / "put it on a server":** one account each (`users add <name>`), and a
  reverse proxy or a VPN in front (`web --public-name <name>` or `web --bind <address>`). Read
  `hostkit/README.md`, "Signing in, and where a host may stand", before setting it up, and tell the user that
  everyone who signs in shares the same data and the same agents.

## Events and automations

An app reports what happened as events with typed arguments and a name people read (`automations` lists
them). The root is their only receiver. An automation is three things: the event, the prompt for the root's
agent, and the mode.

- **Trigger:** `--on crm:deal.won`, narrowed with `--when "value>=5000"` on the event's arguments.
- **Task:** `--prompt`, with `{argument}` filled from the event. What cannot work (unknown event, unknown
  argument, a comparison the type does not allow) is refused when the automation is made.
- **Mode `confirm` (default):** the run waits in the inbox for the user's yes; they may change the task
  there. **`auto`:** it runs at once. Make an automation `auto` only when the user says so: it uses their
  quota without them.
- **Active times:** `--days mo-fr --from 08:00 --to 18:00`. Outside them an event starts nothing; it is
  not caught up later. Without them the automation is always active.
- **No chains:** events that arrive while an automation runs start nothing. At most 20 runs an hour.
- Automations run only while `web` runs. Until then events wait in their app and arrive at the next start.

The inbox is where a person stays in the loop: approvals of automations, questions of an app's agent during
`ask` (it waits there about 90 seconds, then the answer is no), and notices of what ran.

## The levels

| Level | Who | Knows |
|---|---|---|
| Root | the agent of the workspace: this skill, in the root folder | every app by one sentence, the business, the flows |
| App | the main agent of a skill, started by `ask` or by the app's own chat | its `SKILL.md`, its working directory |
| Below | subagents the skill itself defines | one part of the skill's work |

`ask` inside a running dashboard goes through that server. Otherwise it starts the app's agent itself. Both
run the app's check after the answer and give the agent one round to fix what is open.

## Done means

- All writing commands ran without `Error:`.
- `check` reports every app as `ok`, or the open points are named to the user.
- For a delegated task the final message says per app what its agent reported.

## Limits

- An app's agent that needs a permission nobody can give in `ask` is told no; its answer says so. Do that
  step in the app's own chat.
- The agents and the server are `agentkit/` and `hostkit/`, copies of the kits of the same name (repositories
  `Arif043/agentkit` and `Arif043/hostkit`). Never change them here: a new version comes in with the kit's `install.py`.
  Change them in one place and copy.
- A long task can outlast the time an agent's shell allows for one command. Then ask for less at once.
