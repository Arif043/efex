# The host

> The host shows skills in a browser: it reads each skill's `app.json`, calls its command line, and around it serves the chat, the events, the record and the pages of every app.

Part of: [[efex]]

## How it reaches a skill

- [[The host reaches a skill only through its command line]] — no import, one process per request, any language
- [[The host adds the chat and run addresses to every app]] — what every app gets without naming it

## What an app reports

- [[Apps keep their events and the host fetches them after a cursor]] — declared events, checked and handed to one subscriber
- [[An app wakes the host with a call that carries nothing]] — the call that only says "look"
- [[The host notes what nobody else sees in the record]] — broken callbacks, worker output, runs, an app's own log file
- [[The activity monitor shows what runs beside the host and ends it]] — workers and agents with processor and memory, stopped by an administrator

## Work an app orders

- [[An app orders runs for its own agents through onTick]] — scheduled work of an app, with its result handed back

## What pages hear

- [[Pages hear of changes over one stream]] — one stream of places that changed instead of polling
- [[A page asks the server it is handed]] — fetch, changes and session come in `host.server`, so another server can take the host's place

## The contract it reads

- [[The app contract]] — every field of `app.json`
