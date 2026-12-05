# A run does its task and arranges nothing

> The agent is told that it is a run and what started it, so it does the task now instead of setting something up, and commands that change automations are refused in a run.

Part of: [[Automations and the inbox]]

A task often reads like a wish ("call me when a customer is added"). An agent that does not know the moment has come
might set up an automation for it, the very thing it was started by. So before the task the agent is told that this
is a run of the automation, what started it (an event, its schedule, or a person by hand), that what it waits for
has happened, and that it should do the task now, once, and report what it did. It is told to make, change, pause,
start and remove no automation.

The commands themselves enforce this: in a run, the commands that make, change, pause, start or remove an
automation are refused with the message that this is a run of an automation and changes no automation. The chat of
a run is named `run-<number>`, which is how a command knows it was called from one.

## How to write a prompt

Write it as what is to be done when the moment has come, not as a wish:

- right: "A customer was added: call me"
- wrong: "call me when a customer is added"

A prompt across apps should name the apps and their order: nobody watches the run, and without that the agent does
nothing.

## See also

- [[A run ends in Done or Not done]] — how the run reports what it did
- [[An automation is a trigger, a prompt and a mode]] — where the prompt is given
- [[A task across apps is split and handed on piece by piece]] — what a prompt across apps must say

Source: references/automations.md, "Events and automations"; lib/runner.py (`FRAME`, `RUN`); lib/automation_commands.py
