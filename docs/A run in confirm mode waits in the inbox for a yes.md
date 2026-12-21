# A run in confirm mode waits in the inbox for a yes

> In the default mode `confirm` each run waits in the inbox until the user says yes, and may be changed there; `auto` runs at once and is set only when the user says so.

Part of: [[Automations and the inbox]]

An automation has one of two modes, set with `--mode`:

- **`confirm` (the default):** the run waits in the inbox for the user's yes. The user may change the task there
  before it runs.
- **`auto`:** the run starts at once.

The workspace's agent makes an automation `auto` only when the user says so, because an `auto` run uses the user's
quota without them.

## Saying yes

In the dashboard the approval is an item of the inbox. From a terminal:

    efex.py inbox
    efex.py answer 3 yes
    efex.py answer 3 yes --prompt "…"

`answer <number> yes|no` decides an item; for an approval `--prompt` gives the agent a task instead of the
prepared one.

## See also

- [[The inbox is where a person stays in the loop]] — what else waits there
- [[An automation is a trigger, a prompt and a mode]] — where the mode is set
- [[A run does its task and arranges nothing]] — what the run does once it has its yes

Source: references/automations.md, "Events and automations"; `efex.py automation-add --help`, `efex.py answer --help`
