# An app orders runs for its own agents through onTick

> What an app wants done by itself it keeps as orders; the host asks `lifecycle.onTick` for them, runs each one with the app's own agent and reports the result through `lifecycle.onResult`.

Part of: [[The host]]

Two kinds of automation meet in a host. What whoever composes the apps sets up starts *their* agent on an event of an app; in aios that is the app "Automations" (see [[An automation is a trigger, a prompt and a mode]]). What an app does by itself, on a schedule or on something that happened in it, is done by the app's *own* agents, ordered through its lifecycle.

## The order

The host calls `lifecycle.onTick` every minute and at once when the app wakes it. The command prints:

```json
{"runs": [{"id": "card-3", "agent": "", "prompt": "…", "by": "codex", "model": "…"}]}
```

`agent` is empty for the app's main agent, else the name of one of its subagents. `by` and `model` are optional and name the driver: which agent of this computer does the run (`claude`, `codex` …) and with which of its models. Without `by` the host takes the agents in turn, each with the model it starts with; a model without `by` is left out. The agents and their models an app's page may offer come from `api/chat/info`; an agent that is not installed, or a model it does not have, makes the run fail, and the app hears so through `onResult`. The app never calls the host to start anything: the host begins each run it has not begun yet.

## The result

When a run ended, the host calls `lifecycle.onResult` with `{id}` filled in and this on standard input:

```json
{"id": "card-3", "state": "done", "answer": "…"}
```

`state` is `done` or `failed`. The app lists a run until `onResult` told it what came of it, so after a host that fell the run is done again. A result the app does not take is noted, and its order is not begun anew while this host runs.

## Limits

- One run of an app works at a time, at most 20 an hour.
- A permission a run asks for is refused: nobody watches.
- A subagent named in an order works without the app's main agent in between. It may read and use what `chat.tools` and its own head name, but never the app's command line; the app puts its report where it belongs.
- What an app orders reaches its own agents only. An app's agent never starts another app's agent or the composer's agent; it can only raise an event, like any change of its app.

Each run that begins and how it ends is noted in the record ([[The host notes what nobody else sees in the record]]).

## See also

- [[The lifecycle tells an app when it comes into a host and when it leaves]] — the other callbacks
- [[A skill brings its subagents as Markdown files]] — the subagents an order may name
- [[An app wakes the host with a call that carries nothing]] — what makes the host ask at once

Source: host/README.md, "Work an app orders for its own agents" and the table of the contract; host/orders.py
