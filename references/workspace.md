# Running the workspace

For the agent of the workspace, one level above the apps. `AGENTS.md` of the folder you start in holds the rules that always
apply and the exact command line for this root; here is the rest. Every command explains itself:
`<command> --help`.

## What the user asks

- **A task for one app:** `context`, then `ask`. The app's agent does not know this conversation: put every
  name, date and amount into the task, in full sentences, and say what it should answer with. Give the user
  the app's answer in its real extent: what was written, what stayed open, what needs their permission.
- **A task across apps:** split it, `ask` each app in the order the flow in `AGENTS.md` names, hand the
  result of one to the next inside the task text. Without a written flow, show the user the split first.
- **An app's agent asks back.** Inside a running host a conversation stays open after `ask`: the last line of
  the answer names it. If the answer is a question, get what it needs (from the user, or with `ask` from the
  app that holds it) and answer with `ask <app> --talk <name> "…"`. The app's agent still knows everything
  said. A conversation nobody goes on with closes by itself after a while. Without a running host every `ask`
  stands alone.
- **"What is open?":** `check`. It runs every app's own check and that of the knowledge base. Asked about one
  app: `check <app>`, which looks at that one alone.
- **"Hook this skill in":** `add <skill folder> <working directory>`. A skill without `app.json` is refused; do
  not write a contract for a foreign skill without the user.
- **Two apps of one skill** (a CRM for companies, one for private customers): the first sentence of each in
  the table of `AGENTS.md`, in bold, says what it is for. Choose by it; if it does not settle which app a task
  belongs to, ask the user. "A second CRM for …": `clone <app> --title … --purpose … --original-purpose …`;
  ask the user for both purposes, never make them up.
- **A new flow between apps:** it is written into `AGENTS.md`, with the user, never into a skill. A skill that
  names another skill is a defect.
- **"Work through the board" / "the agent should take the cards":** with the skill kanban hooked in, one
  automation hands every ready card to the agent: `automation-add --on kanban:card.ready --queue …`. The whole
  command stands in the kanban skill, `references/agent.md`. `--queue` lets events that arrive while the agent
  works wait and follow one at a time; without it they start nothing.
- **"Every morning …" / "every two hours …" / "on Mondays at nine …":** an automation that starts by the clock:
  `automation-add --title "Morning plan" --cron "0 8 * * 1-5" --prompt "…"`. A schedule is a cron expression of
  five fields (minute hour day month weekday, Sunday is 0), in the time of this computer, at most every five
  minutes. `--at "08:00" --days mo-fr` and `--every 2h` are short for the common ones. If the agent works at
  that moment, the run starts afterwards. A time that passed while the workspace was not running is made up
  for once: only the last one missed starts. `--agent` and `--model` name who does it.
- **"Do that now" / "pause it":** `automation-run <name>` starts an automation at once, whatever starts it
  otherwise; `automation-pause <name>` and `automation-resume <name>` stop and start it without removing it.
- **"Show me the files" / "where is that document":** the app Files in the dashboard shows what the apps keep
  as files, one place per app that has any (an app says so under `files` in its `app.json`). A file is shown
  there, never made or changed.
- **"Add a user" / "who may sign in":** the app Users in the dashboard, for an administrator, or
  `users add <name>`. Never type a password for the user and never ask for one in the chat.
- **Starting, stopping, moving the dashboard:** `README.md` of aios, "The service".

## Events and automations

An app reports what happened as events with typed arguments and a name people read (`automations` lists
them). The root is their only receiver. An automation is a name, what starts it, the prompt for the
workspace's agent, and the mode. `automation-add` with the name of one that exists replaces it.

- **Triggers:** events of apps (`--on crm:deal.won`, narrowed with `--when "value>=5000"` on what they carry),
  schedules (`--cron`), or both, each as often as needed. With none it starts only by hand (`automation-run`).
- **Task:** `--prompt`, with `{argument}` filled from the event; `{date}` and `{time}` say when the run began.
  What cannot work (unknown event, an argument no trigger carries, a comparison the type does not allow) is
  refused when the automation is made.
- **Mode `confirm` (default):** the run waits in the inbox for the user's yes; they may change the task
  there. **`auto`:** it runs at once. Make an automation `auto` only when the user says so: it uses their
  quota without them.
- **Active times:** `--days mo-fr --from 08:00 --to 18:00`. Outside them an event starts nothing; it is
  not caught up later. Without them an event always starts it. A schedule says its days and hours itself.
- **No chains:** events that arrive while an automation runs start nothing. At most 20 runs an hour.
- Automations run only while the host runs. Until then events wait in their app and arrive at its next start.
- **What a run did** stands with the automation, in its history (`runs`, or the automation's page in the
  dashboard, where a run opens as a chat that can be gone on with). Only a run that failed is put into the inbox.

The inbox is where a person stays in the loop: approvals of automations, questions of an app's agent during
`ask` (it waits there about 90 seconds, then the answer is no), and notices of runs that failed.

## Calling the user

A call makes the dashboard ring like a phone, over whatever the user has open:

    call --reason "<one line: what it is about>" --text "<what happened and what you need, in a few sentences>"

- **Call only for what cannot wait:** something that costs money, a customer or a deadline within hours unless
  the user acts. Everything else is in the history of the automation that ran. An
  automation's prompt may say when to call, e.g. "call me if the value is above 10,000".
- **One call per matter.** The command waits while it rings and prints what became of it. Do not call again
  for the same matter.
- **Taken:** `--text` is read aloud to the user and stands on the screen. Write it so it stands alone and can
  be spoken: who, what, until when, and the one question you need answered. No lists, no Markdown.
- **The user answers in the call.** If the workspace has a voice of a provider, that voice talks with them and
  hands you what needs the apps, as a message that begins with "[The user asks this on the phone". Without one
  they answer you directly, and their first words come with a note that you are on the phone. Either way: do
  the task as always, then answer in a few short spoken sentences. The conversation ends when they hang up.
- **Declined, missed, or in the quiet hours:** nothing is lost, what you said waits in the inbox. Go on with
  what does not need the answer.
- The user sets under Settings, or with `calls`, whether calls ring and when it stays quiet.

## The vault

Keys of providers and tokens lie sealed in the vault of the workspace. `vault` lists their names; no command shows
a value, and you never need one: what uses an entry, like the voice in a call, takes it itself. If something
needs a key that is not there, tell the user its name and that they put it in under Vault in the dashboard, or
with `vault-set <name>` in a terminal. Never ask for a key in the chat, and never write one into a note.

## The levels

| Level | Who | Knows |
|---|---|---|
| Root | the agent of the workspace, in the dashboard or in a terminal opened in the root | every app by one sentence, the business, the flows; keeps the knowledge base |
| App | the main agent of a skill, started by `ask` or by the app's own chat | its `SKILL.md`, its working directory, and where the knowledge base is, to read |
| Below | subagents the skill itself defines | one part of the skill's work |

`ask` inside a running host goes through that host. Otherwise it starts the app's agent itself. Both run the
app's check after the answer and give the agent one round to fix what is open.

## Done means

- All writing commands ran without `Error:`.
- After you wrote or changed notes: `note-check`, which looks at the knowledge base alone. Of its lines
  `NOTE …` none is one you caused; what was open before is named, not concealed.
- You look at what you used, nothing else: no app's check is run because you wrote a note. What `check`
  reports of an app is that app's, not yours: nobody hands it to you after your answer, and you do
  not go looking for it. It is looked at when you hand a task to that app, whose agent then gets its own check,
  or when the user asks what is open.
- Every note written or changed is named in the final message as `[[Title]]`, with the reviewer's verdict in
  its real extent.
- For a delegated task the final message says per app what its agent reported.

## Limits

- An app's agent that needs a permission nobody can give in `ask` is told no; its answer says so. Do that
  step in the app's own chat.
- A long task can outlast the time an agent's shell allows for one command. Then ask for less at once.
- `aios.json` and the marked blocks of `AGENTS.md` are written by aios only. Never change them by hand.
  The subagents lie in the user's own folders (`~/.claude/agents`, `~/.codex/agents`): the host puts them there.
