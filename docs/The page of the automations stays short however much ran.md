# The page of the automations stays short however much ran

> The dashboard's page of the automations says how they stand at the top, marks only the runs that did not do their task, and shows a few runs and the first lines of a prompt until more is asked for.

Part of: [[Automations and the inbox]]

**How they stand, first.** The page opens on a card with a ring: how many of the last runs did their task, and in
words whether all is well or which automations did not do their task the last time. The page of one automation
opens the same way, for its own runs.

**Only what differs is marked.** A run that did its task stands quiet, with when it began and how long it took. A
run that was not done, failed, was stopped or skipped carries a tag that says so, and one at work a tag that turns.
In the list of the automations a tag stands beside one that is paused, at work, or did not do its task the last time.

**A few, then all.** The list of runs shows the newest five or six; "Show all" brings the rest. Where runs did not
do their task, a choice above the list shows only those. A run opens to what the agent answered, drawn as the
Markdown it is and cut after eight lines, and to the chat it was kept as; one run is open at a time.

**The prompt is cut.** On the page of one automation the prompt shows its first six lines
([[Long words are cut short until they are asked for]]), so the history stands on the first screen even under a
prompt of a hundred lines.

**What removes stands last.** "Run now" and "Edit" stand beside the title; "Remove automation" at the foot of the
page, away from them.

The page shows what the workspace hands it: the last 80 runs of all automations together
(`lib/inbox_commands.py`, `view_inbox`). The numbers say "of the last … runs" for that reason.

## Why

With a long prompt and thirty runs the page of one automation was four screens of rows that all looked alike: the
prompt in full, then every run with a date as numbers and its state in small grey words. What a person looks for
there, did it work and if not why, was the hardest thing to find.

## See also

- [[A run ends in Done or Not done]] — the states a run ends in
- [[An automation is a trigger, a prompt and a mode]] — what the page shows of one automation
- [[Numbers are drawn where a glance says more]] — the ring
- [[The inbox is where a person stays in the loop]] — where a run that was not done also shows

Source: web/static/js/automations.js, automation-detail.js, automation-runs.js, automation-figures.js
