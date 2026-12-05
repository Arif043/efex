# An automation is a trigger, a prompt and a mode

> An automation is a name, what starts it, the prompt for the workspace's agent, and whether a person confirms each run.

Part of: [[Automations and the inbox]]

Apps report what happened as events with typed arguments and a name people read; the root is their only receiver,
and `automations` lists them. An automation ties such events, or a schedule, to a task for the agent of the
workspace. It is made with `automation-add`:

    aios.py automation-add --title "Thanks" --on shop:order.paid --prompt "{customer} paid {amount}. Have the shop send a thank-you." --mode confirm

- **Name:** `--name`, lower case; by default made from the title or the event. `--title` is what people call it.
  `automation-add` with the name of one that exists replaces it.
- **What starts it:** `--on <app>:<event>` and `--cron` (or `--at`, `--every`), each as often as needed. With none it
  starts only by hand.
- **The task:** `--prompt`. `{argument}` is filled from the event; `{date}` and `{time}` say when the run began.
- **The mode:** `--mode confirm` (the default) or `auto`.
- **Who does it:** `--agent` (`auto`, the agents in turn, by default, or one by name such as `claude` or `codex`) and
  `--model`.
- `--paused` keeps it without starting anything until it is resumed.

What cannot work is refused when the automation is made: an unknown event, an argument no trigger carries, or a
comparison the type does not allow.

Automations run only while the host runs. Until then events wait in their app and arrive at its next start.

The commands: `automations`, `automation-add`, `automation-run`, `automation-pause`, `automation-resume`,
`automation-remove`, `runs`.

## See also

- [[Automations start on events, by the clock or by hand]] — the triggers in detail
- [[A run in confirm mode waits in the inbox for a yes]] — the two modes
- [[A run does its task and arranges nothing]] — how to word the prompt
- [[Apps keep their events and the host fetches them after a cursor]] — where the events come from
- [[An app orders runs for its own agents through onTick]] — the other kind of automation, an app's own

Source: references/automations.md, "Events and automations"; `aios.py automation-add --help`; README.md, "Commands"
