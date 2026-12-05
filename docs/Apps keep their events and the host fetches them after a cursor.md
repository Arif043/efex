# Apps keep their events and the host fetches them after a cursor

> An app stores the events it declares itself, and the host asks for those that came after a cursor, checks them against the contract and hands them to its one subscriber.

Part of: [[The host]]

An app may declare events with typed arguments in its contract:

```json
"events": {
  "read": ["events", "--since={cursor=0}"],
  "types": { "deal.won": { "title": { "en": "Deal won", "de": "Deal gewonnen" }, "args": { "customer": "text", "value": "number" } } }
}
```

- `title` is the name people read: one text, or one per language.
- `read` is the command that prints `{"events": [{"id", "type", "time", "args"}], "cursor": n}`, the events after `{cursor}`.
- Argument types are `text`, `id`, `date`, `number` and `bool`.

## Checked before delivery

An event of a type the contract does not declare, or with a wrong argument, is a defect of the app. It is not delivered; it is kept in `Pump.rejected` and noted as a warning (see [[The host notes what nobody else sees in the record]]). One app is read at a time, so no event is delivered twice.

## The subscriber

A host has one subscriber or none:

```python
serve(apps, …, subscriber=lambda host: MySubscriber(host), cursors=…)
```

`Subscriber.receive(event)` gets every checked `Event(app, id, type, time, args)`; `Subscriber.idle()` is called every few seconds and after each delivery. `cursors` (`get(app)`, `set(app, n)`) remembers how far each app was read; the default forgets it when the host stops. In aios the events are what [[Automations start on events, by the clock or by hand|automations start on]].

## When the host looks

- when the app wakes it ([[An app wakes the host with a call that carries nothing]]),
- after every page command and every answer of an agent,
- every minute, for events no command raises (a day that has come).

Because the events stay with the app until they are fetched, nothing is lost while no host runs.

## See also

- [[An app wakes the host with a call that carries nothing]] — how an app says that something is new
- [[The lifecycle tells an app when it comes into a host and when it leaves]] — where the app gets its wake address

Source: host/README.md, "Events: what an app reports, for one subscriber"; host/events.py
