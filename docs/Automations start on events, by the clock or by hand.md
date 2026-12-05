# Automations start on events, by the clock or by hand

> An automation starts on events of apps, on a cron schedule, or by hand with `automation-run`, within limits that keep runs from chaining.

Part of: [[Automations and the inbox]]

## On events

`--on <app>:<event>` starts it whenever that event of the app comes. `--when "value>=5000"` narrows it on what the
event carries; it may be given several times, or several conditions in one with `;`.

**Active times** limit events: `--days mo-fr --from 08:00 --to 18:00`. Outside them an event starts nothing and is
not caught up later; `"22:00"` to `"06:00"` runs over midnight. Without active times an event always starts it.

## By the clock

`--cron` takes a cron expression of five fields (minute hour day month weekday, Sunday is 0), in the time of this
computer, at most every five minutes:

    aios.py automation-add --title "Morning plan" --cron "0 8 * * 1-5" --prompt "…"

`--at "08:00" --days mo-fr` and `--every 2h` are short for the common ones. If the agent is working at that moment,
the run starts afterwards. A time that passed while the workspace was not running is made up for once: only the
last one missed starts.

## By hand

`automation-run <name>` starts an automation at once, whatever starts it otherwise. With no trigger at all it starts
only this way. `automation-pause <name>` and `automation-resume <name>` stop and start it without removing it.

## Limits

- **No chains:** events that arrive while an automation runs start nothing.
- At most 20 runs an hour.
- **`--queue`** is for work handed over piece by piece, like cards of a board: events that arrive while the agent
  works wait and follow one at a time instead of starting nothing.
- Automations run only while the host runs; until then events wait in their app.

## See also

- [[An automation is a trigger, a prompt and a mode]] — what the rest of an automation is
- [[The service keeps the host running]] — why the host should run all the time
- [[A run in confirm mode waits in the inbox for a yes]] — what happens once a run is started

Source: references/automations.md, "What the user asks" and "Events and automations"; `aios.py automation-add --help`, `aios.py automation-run --help`
