# The inbox is where a person stays in the loop

> The inbox holds what waits for the user: approvals of automations, questions of an app's agent during `ask`, and notices of runs that failed or were not done.

Part of: [[Automations and the inbox]]

Agents work without a person watching, in runs of automations and in tasks handed on with `ask`. The inbox is the
one place where what needs a person waits. It is kept in `aios.sqlite` of the root, written only by aios.

## What arrives there

- **Approvals of automations.** A run in mode `confirm` waits for the user's yes; the user may change the task.
- **Questions of an app's agent during `ask`.** A permission it asks for waits about 90 seconds; then the answer is
  no, and the agent's answer says it was not allowed.
- **Notices of runs** that failed or ended "Not done". A run that was done is not put there; it stands in the
  automation's history.
- **What a call said** when it was declined, missed or fell in the quiet hours.

## Answering

    aios.py inbox
    aios.py answer <number> yes|no [--prompt …]

`--prompt` gives an approved run a task instead of the prepared one.

## See also

- [[A run in confirm mode waits in the inbox for a yes]] — approvals
- [[A run ends in Done or Not done]] — which runs become notices
- [[ask hands a task to the agent of one app]] — where questions of an app's agent come from
- [[A call rings the dashboard like a phone]] — for what cannot wait for the inbox

Source: references/automations.md, last paragraph; references/calls.md; README.md, "In the root" and "Commands"; `aios.py inbox --help`, `aios.py answer --help`; lib/delegate.py (`PERMISSION_SECONDS`)
