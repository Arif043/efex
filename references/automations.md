# Automations and the inbox

For the agent of the workspace. Read when `AGENTS.md` of the folder you start in sends you here; that file holds the
rules that always apply and the exact command line. Every command explains itself: `<command> --help`.

## What the user asks

- **"Every morning …" / "every two hours …" / "on Mondays at nine …":** an automation that starts by the clock:
  `automation-add --title "Morning plan" --cron "0 8 * * 1-5" --prompt "…"`. A schedule is a cron expression of
  five fields (minute hour day month weekday, Sunday is 0), in the time of this computer, at most every five
  minutes. `--at "08:00" --days mo-fr` and `--every 2h` are short for the common ones. If the agent works at
  that moment, the run starts afterwards. A time that passed while the workspace was not running is made up
  for once: only the last one missed starts. `--agent` and `--model` name who does it.
- **"Do that now" / "pause it":** `automation-run <name>` starts an automation at once, whatever starts it
  otherwise; `automation-pause <name>` and `automation-resume <name>` stop and start it without removing it.

## Events and automations

An app reports what happened as events with typed arguments and a name people read (`automations` lists
them). The root is their only receiver. An automation is a name, what starts it, the prompt for the
workspace's agent, and the mode. `automation-add` with the name of one that exists replaces it.

- **Triggers:** events of apps (`--on <app>:<event>`, narrowed with `--when "value>=5000"` on what they carry),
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
- **A run does its task and arranges nothing.** The agent is told before the task that it is a run and what
  started it. In a run the commands that make, change, pause, start or remove an automation are refused: write
  a prompt as what is to be done when the moment has come ("A customer was added: call me"), not as a wish
  ("call me when a customer is added").
- **`--queue`:** for work that is handed over piece by piece. Events that arrive while the agent works wait
  and follow one at a time, instead of starting nothing.
- Automations run only while the host runs. Until then events wait in their app and arrive at its next start.
- **What a run did** stands with the automation, in its history (`runs`, or the automation's page in the
  dashboard, where a run opens as a chat that can be gone on with). Only a run that failed or was not done is put
  into the inbox.
- **Done or not done:** nobody watches a run, so the agent ends it with a line "Done: …" or "Not done: …". If the
  task does not say enough to do it, for a task across apps how it is split and in which order, it does nothing.
  A run that ends in "Not done:", or in neither, is "held": the inbox shows it. Write a prompt across apps so it
  says the apps and their order.

The inbox is where a person stays in the loop: approvals of automations, questions of an app's agent during
`ask` (it waits there about 90 seconds, then the answer is no), and notices of runs that failed or were not done.
