# An agent that works for another is shown in that one's chat

> When an app's agent delegates through the host, every step of the agent that works for it is passed into the delegating chat as `handed` events and shown as a block that folds when done.

Part of: [[Agents]]

The agent of an app that delegates hands a task to the agent of another app through the host, with `POST chat` of
that app. Its own process knows the chat it works in as `$HOST_CHAT`. A call that names that chat as `"for"` is
watched there:

- every text, step, question and check of the working agent is passed into the stream of that chat as an event
  `handed` (`id`: the kind of the event, `detail`: the name of the app);
- `done` follows when it has ended.

The chat page shows these events as a block that fills while the agent works and folds when it is done. So a person
watching the delegating chat sees what the other agent does without opening its app.

## See also

- [[ask hands a task to the agent of one app]] — the command that delegates
- [[Every app has the same chat in its page]] — the chat page that shows the block
- [[Pages hear of changes over one stream]] — how pages learn of changes otherwise

Source: host/README.md, "An agent that works for another one"; references/delegating.md, "The levels"
