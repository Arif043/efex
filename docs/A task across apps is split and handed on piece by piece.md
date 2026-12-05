# A task across apps is split and handed on piece by piece

> The workspace's agent splits a task that needs several apps, asks each in turn, and hands the result of one to the next inside the task text.

Part of: [[Agents]]

No app's agent knows another app, so a task that touches several apps is put together by the agent of the
workspace. It splits the task, hands each part with `ask` to its app in turn, and puts what one app answered into
the task it gives the next.

- **If the task does not say how, the user sees the split first.** The agent shows how it would divide the work
  before it starts.
- **In a run of an automation nobody is there to see it.** If the prompt does not say how the task is split and in
  which order, the agent does nothing and ends the run as "Not done"; the inbox then shows the user what is missing.
  A prompt across apps should therefore name the apps and their order.
- **An app may ask back** during its part. Inside a running host the conversation stays open and the agent answers
  with `ask <app> --talk <name> "…"`, getting what is needed from the user or from the app that holds it.

**Two apps of one skill** (for example one for companies and one for private customers) are told apart by the first
sentence of each in the table of `AGENTS.md`, set in bold. The agent chooses by it; if it does not settle which app a
task belongs to, it asks the user.

**How apps work together is the user's to say.** A rule for it is written where and as the user says, never into a
skill.

## See also

- [[ask hands a task to the agent of one app]] — the step that is repeated per app
- [[A run ends in Done or Not done]] — what happens when a run's prompt does not say the split
- [[One skill can run as several apps that each say what they are for]] — how two apps of one skill are told apart

Source: references/delegating.md, "What the user asks"; references/automations.md, "Events and automations"
