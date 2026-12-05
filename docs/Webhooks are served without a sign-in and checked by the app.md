# Webhooks are served without a sign-in and checked by the app

> An app names addresses that a service outside may call; the host serves them without a sign-in and passes each call unchanged to a command, because only the app can tell whether a call is genuine.

Part of: [[The app contract]]

An app that is told things by a service outside, such as a messenger that hands over a new message, names an address for it in its contract, with the command that answers:

```json
"webhooks": {"telegram/{account}": ["webhook", "telegram", "{account}"]}
```

The host serves `<app>/hooks/<address>` without a sign-in, for GET and POST, and calls the command with the call on standard input:

    {"method": "POST", "path": "telegram/main", "values": {"account": "main"}, "headers": {…}, "query": {…}, "body": "…"}

What the command prints goes back: `{"status": 200, "body": …}`, where the body is a text or anything JSON holds; nothing printed is a plain 200. Both sides are plain JSON, so the command needs nothing of the host to read the one and print the other.

## Who checks what

- Whether a call is genuine only the app can tell: every service signs in its own way. Headers (names in lower case) and the body reach it unchanged, and it checks before it keeps anything.
- The host sets the limits: a call holds at most 1 MB of text (else 413), and one webhook takes 120 calls in a minute (the rest get 429). A call refused for that, and a command that breaks, are noted in the record.

## Telling the service the address

The app gets the address its webhooks stand under in `onMounted` as `{hooks}`: the name the host is reached by from outside, or its address on this computer if it has none ([[The lifecycle tells an app when it comes into a host and when it leaves]]).

## After a call

After a call that was answered the app is looked at, as when it wakes the host: its events are fetched and it is asked what it wants done, so nothing waits for the minute ([[An app wakes the host with a call that carries nothing]]).

## See also

- [[Where a host stands decides what must be in front of it]] — how a host gets a name outside reaches
- [[Nobody uses a host without an account]] — the rule webhooks are the exception to

Source: host/README.md, "Webhooks"; host/hooks.py, host/asgi.py
