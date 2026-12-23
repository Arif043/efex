# A run ends in Done or Not done

> Nobody watches a run, so the agent ends it with a line "Done: …" or "Not done: …", and only a run that failed or was not done reaches the inbox.

Part of: [[Automations and the inbox]]

The agent ends every run with a line of its own, in these words whatever language it answers in:

- `Done:` and what it did, or
- `Not done:` and what is missing or stopped it, and how it would do it.

If the task does not say enough to do it (for a task across apps, how it is split and in which order), the agent
does nothing and says so in a "Not done:" line.

A run that ends in "Not done:", or in neither line, is "held": the inbox shows it.

## Where a run's result stands

What a run did stands with the automation, in its history: `runs` (`--last N`, by default 20) on the command line,
or the automation's page in the dashboard, where a run opens as a chat that can be gone on with. Only a run that
failed or was not done is put into the inbox. The record also notes that a run began and how it ended.

## See also

- [[A run does its task and arranges nothing]] — what the agent is told before the task
- [[The page of the automations stays short however much ran]] — how the dashboard shows the runs
- [[The inbox is where a person stays in the loop]] — where held and failed runs appear
- [[The host notes what nobody else sees in the record]] — runs in the record

Source: references/automations.md, "Events and automations"; lib/runner.py (`FRAME`, `DONE`, `NOT_DONE`, `HELD`); `efex.py runs --help`; README.md, "Commands" (`log`)
