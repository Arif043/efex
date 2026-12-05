# A call rings the dashboard like a phone

> For what cannot wait, the agent runs `call`, which rings in the dashboard over whatever the user has open, reads the text aloud when taken, and lets the user answer by voice.

Part of: [[Automations and the inbox]]

    aios.py call --reason "Deal Brandt: offer expires today" --text "Brandt has not answered the offer over 12,000 EUR. It expires at 18:00. Shall I extend it by a week?"

`--reason` is the one line the user reads while it rings; `--text` is what the agent says when the call is taken;
`--wait` is how many seconds it rings (default 40).

## Only for what cannot wait

The agent calls only for something that costs money, or a customer or a deadline within hours unless the user acts.
Everything else is in the history of the automation that ran. An automation's prompt may say when to call, for
example "call me if the value is above 10,000".

- **One call per matter.** The command waits while it rings and prints what became of it; the agent does not call
  again for the same matter.
- **The text stands alone and can be spoken:** who, what, until when, and the one question; no lists, no Markdown.

## Where it rings, and what follows

It rings in every open page of the dashboard and on each device switched on under Settings, Calls, "Ring this
device". When it is taken, `--text` is read aloud and stands on the screen. If the workspace has a voice of a
provider, that voice talks with the user and hands the agent what needs the apps, as a message beginning with
"[The user asks this on the phone"; without one the user answers the agent directly. The conversation ends when
they hang up.

Declined, missed, or in the quiet hours, nothing is lost: what the agent said waits in the inbox.

`calls --ring on|off` and `--quiet-from HH:MM --quiet-to HH:MM` (or `--no-quiet`) set whether and when calls ring;
with `--ring off` what the agent says goes to the inbox. `voice --provider gemini --key <entry>` chooses the voice;
without one the browser reads aloud and this computer writes down what the user says.

## See also

- [[A call rings on a closed phone through Web Push]] — ringing while the dashboard is closed
- [[The inbox is where a person stays in the loop]] — where an unanswered call ends up

Source: references/calls.md; `aios.py call --help`, `aios.py calls --help`; README.md, "Commands"
