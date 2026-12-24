# The host notes what nobody else sees in the record

> Because the host calls every command of an app, it notes what would otherwise go unseen and hands each note to its subscriber, which efex shows as the record.

Part of: [[The host]]

## What is noted

That a callback of the lifecycle broke, that an event did not fit the contract, what a worker printed and that it ended, that an app could not be mounted, that a run began and how it ended. A command of a page that fails is noted with what it printed: the page is told, and so is the record.

Each note goes to the subscriber as `Subscriber.noted(app, level, source, text)`, with the level `info`, `warning` or `error`. The subscriber keeps them; without a subscriber nothing is kept. A note never breaks what it is about.

## What an app says itself

An app says what it has to say without knowing the host. `onMounted` hands it the name of a file as `{log}`, which it keeps beside its wake address:

    "onMounted": ["subscribe", "--url={url}", "--log={log}"]

From then on it appends one line of JSON for every entry:

    {"level": "warning", "source": "telegram", "text": "The token of the Telegram account ends in three days."}

- The levels are `debug`, `info`, `warning` and `error`; `source` says where in the app the entry comes from.
- An app that was handed no file, because no host runs it, writes the same on standard error.
- The host takes what stands in the file after every command it called and at every look at the app, also what a command wrote that somebody else started, and notes it under the name the app is mounted with (`logs.py`).
- `onUnmounted` makes the app forget the file.

## Without the app doing anything

- What a worker writes to standard error is noted as an error, lines that come together as one entry; what it prints otherwise as info. The source is `worker <name>`, with the name its app gives it.
- An exception no script caught is logged as an error by `caught/sitecustomize.py`, which the host puts on the path of the processes it starts.

In efex the record is the command `log` and, for administrators, the tile "Record" in the dashboard.

## See also

- [[The lifecycle tells an app when it comes into a host and when it leaves]] — where `{log}` is handed over
- [[Apps keep their events and the host fetches them after a cursor]] — events that do not fit are noted here
- [[An app orders runs for its own agents through onTick]] — runs that begin and end are noted

Source: host/README.md, "What the host notes"; README.md, "Commands" (the record); host/logs.py, host/workers.py
