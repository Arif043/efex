# The lifecycle tells an app when it comes into a host and when it leaves

> `lifecycle.onMounted` and `lifecycle.onUnmounted` are commands the host calls when an app comes into it and when it leaves, handing it on arrival the addresses and the file it may use.

Part of: [[The app contract]]

```json
"lifecycle": {
  "onMounted": ["subscribe", "--url={url}", "--log={log}"],
  "onUnmounted": ["unsubscribe"]
}
```

## onMounted

Called when the app comes into the host. It may take three placeholders:

- `{url}`: the address the app calls when it has something new. The call carries nothing; it only says "look" ([[An app wakes the host with a call that carries nothing]]).
- `{hooks}`: the address its webhooks stand under, as a service outside reaches it — the name the host is reached by from outside, or its address on this computer if it has none ([[Webhooks are served without a sign-in and checked by the app]]).
- `{log}`: the file it appends what it has to say to ([[The host notes what nobody else sees in the record]]).

A composer may add further values ([[A composer hands every app further values when it comes in]]). All of them are the app's to keep or to leave out: without a host it has none.

## onUnmounted

Called when the app leaves the host: nobody is to be called any more, and the app forgets its log file. A plain kill or `Ctrl+C` of the host closes the agents and tells the apps the host is gone.

## The rest of the lifecycle

- `lifecycle.onTick` and `lifecycle.onResult` let the app order runs for its own agents ([[An app orders runs for its own agents through onTick]]).
- `workers` (beside `lifecycle`) names the commands the host starts with itself and ends with itself, each by a name in lower case: `{"listen": ["listen"]}` for an app that waits for messages, `{"listen": ["listen"], "sync": ["sync", "--every=60"]}` for one that keeps two running. Each is a process of its own, must end on a plain kill, and is noted in the record under its name (`worker sync`). Workers also start or end with their app when the app comes into a running host or leaves it.

A callback that breaks is noted in the record. An app that cannot be mounted while the host runs is left out and tried again; at the start it is an error.

## See also

- [[A running host follows the apps the root names]] — when apps come and go while the host runs
- [[app.json is the contract between a skill and a host]] — the other fields

Source: host/README.md, "The contract", "Events", "What the host notes", "Signing in"; host/workers.py, host/run.py
