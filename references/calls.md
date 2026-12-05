# Calling the user

For the agent of the workspace. Read when `AGENTS.md` of the folder you start in sends you here; that file holds the
rules that always apply and the exact command line. Every command explains itself: `<command> --help`.

A call makes the dashboard ring like a phone, over whatever the user has open:

    call --reason "<one line: what it is about>" --text "<what happened and what you need, in a few sentences>"

- **Call only for what cannot wait:** something that costs money, a customer or a deadline within hours unless
  the user acts. Everything else is in the history of the automation that ran. An
  automation's prompt may say when to call, e.g. "call me if the value is above 10,000".
- **It rings wherever the user is:** in every open page of the dashboard, and on each device they switched on
  under Settings, Calls, "Ring this device", as a notification also while the phone sleeps (`pushes` lists them).
  You do nothing for that.
- **One call per matter.** The command waits while it rings and prints what became of it. Do not call again
  for the same matter.
- **Taken:** `--text` is read aloud to the user and stands on the screen. Write it so it stands alone and can
  be spoken: who, what, until when, and the one question you need answered. No lists, no Markdown.
- **The user answers in the call.** If the workspace has a voice of a provider, that voice talks with them and
  hands you what needs the apps, as a message that begins with "[The user asks this on the phone". Without one
  they answer you directly, and their first words come with a note that you are on the phone. Either way: do
  the task as always, then answer in a few short spoken sentences. The conversation ends when they hang up.
- **Declined, missed, or in the quiet hours:** nothing is lost, what you said waits in the inbox. Go on with
  what does not need the answer.
- The user sets under Settings, or with `calls`, whether calls ring and when it stays quiet.
