# Handing work to the apps

For the agent of the workspace. Read when `AGENTS.md` of the folder you start in sends you here; that file holds the
rules that always apply and the exact command line. Every command explains itself: `<command> --help`.

## What the user asks

- **A task for one app:** `context`, then `ask`. The app's agent does not know this conversation: put every
  name, date and amount into the task, in full sentences, and say what it should answer with. Give the user
  the app's answer in its real extent: what was written, what stayed open, what needs their permission.
- **A task across apps:** split it, `ask` each app in turn, hand the result of one to the next inside the task
  text. If the task does not say how, show the user the split first. In a run of an automation nobody is there to
  see it: do nothing and answer as the run's first lines say, and the inbox shows the user what is missing.
- **An app's agent asks back.** Inside a running host a conversation stays open after `ask`: the last line of
  the answer names it. If the answer is a question, get what it needs (from the user, or with `ask` from the
  app that holds it) and answer with `ask <app> --talk <name> "…"`. The app's agent still knows everything
  said. A conversation nobody goes on with closes by itself after a while. Without a running host every `ask`
  stands alone.
- **"What is open?":** `check`. It runs every app's own check and that of the context. Asked about one
  app: `check <app>`, which looks at that one alone; `check context` looks at the context alone.
- **"Hook this skill in":** `add <skill> [<working directory>]`, the skill as a folder, a `.zip` file or a Git
  address; it is copied into `_skills/` of the workspace. First `add <skill> --look` and tell the user what it
  brings. A new version: `update <skill>`. A skill without `app.json` is refused; do not write a contract for a
  foreign skill without the user.
- **Two apps of one skill** (one for companies, one for private customers): the first sentence of each in
  the table of `AGENTS.md`, in bold, says what it is for. Choose by it; if it does not settle which app a task
  belongs to, ask the user. "A second one for …": `clone <app> --title … --purpose … --original-purpose …`;
  ask the user for both purposes, never make them up.
- **How apps work together is the user's to say.** If they want it written down, write it where and as they
  say, never into a skill. A skill that names another skill is a defect, and so is a rule here that names one:
  what an app can do, its sentence in the table of `AGENTS.md` says, and its own agent knows the rest.

## The levels

| Level | Who | Knows |
|---|---|---|
| Root | the agent of the workspace, in the dashboard or in a terminal opened in the root | every app by one sentence, the business; keeps the context |
| App | the main agent of a skill, started by `ask` or by the app's own chat | its `SKILL.md`, its working directory, and where the context is, to read |
| Below | subagents the skill itself defines | one part of the skill's work |

`ask` inside a running host goes through that host. Otherwise it starts the app's agent itself. Both run the
app's check after the answer and give the agent one round to fix what is open.

## Limits

- An app's agent that needs a permission nobody can give in `ask` is told no; its answer says so. Do that
  step in the app's own chat.
- A long task can outlast the time an agent's shell allows for one command. Then ask for less at once.
