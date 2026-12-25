# What the agents used up is counted, and automations get a limit a day

> Every answer of an agent is kept with its tokens, by app, by automation and by day; above a limit, automations that run by themselves ask first.

Part of: [[Automations and the inbox]]

An automation in the mode `auto` runs while nobody looks. What it takes has to be seen, and there has to be a point
where a person is asked again.

## What is counted

An agent says at the end of an answer what it took. The host reads it (`host/agents/usage.py`), shows it in no chat
and tells its subscriber (`Subscriber.used`); efex keeps a line for each answer in `efex.sqlite`, for 400 days.

- **Read**: every token the model was given, also from its cache; **written**: every token it wrote.
- **What it would cost**, where the agent names it: Claude Code and Pi do, by the prices of the API. It is an estimate
  and no bill, and with a subscription nothing is paid by the token. Codex names none.
- Claude Code and Codex count **a session as a whole**, also after a new start. efex keeps the last number of every
  session and takes the difference. A session from before efex counted begins with its second answer.
- An answer that was stopped names no numbers. They come with the next answer of its session.

**What it was for.** A task the workspace's agent hands to an app counts for the chat it came from. A run of an
automation is such a chat, so a run has the tokens of everything that was done for it, in every app.

## The limit

`usage --limit 5000000`, or "Limit for automations" on the page: so many tokens may be used a day by what automations
started. After that, an automation in the mode `auto` puts its next run into the inbox like one in the mode `confirm`,
and the entry says why. Nothing is lost, and a yes starts it. What a person starts is never held back, and a run at
work is not cut off, since its numbers come with its answer: the last run may go beyond the limit. There is no limit
until somebody sets one. Beside it stands the limit of 20 runs an hour.

## Where it is seen

In the tile Activity Monitor under "Usage", for administrators: the last 14 days as columns, then the last 30 days by
automation, app and agent. A run says its tokens where it is opened. At a terminal: `usage`.

## See also

- [[A run in confirm mode waits in the inbox for a yes]] — what an automation does above the limit
- [[Automations start on events, by the clock or by hand]] — the limit of runs an hour
- [[The activity monitor shows what runs beside the host and ends it]] — the page it stands on
- [[ask hands a task to the agent of one app]] — how work is handed on

Source: host/agents/usage.py, host/spending.py, lib/usage.py, lib/receiver.py; web/static/js/usage.js, usage-figures.js, amounts.js; tests/test_usage.py; the documentation of Claude Code on cost tracking, and a session of each agent looked at on 2026-12-26
