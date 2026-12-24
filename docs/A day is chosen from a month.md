# A day is chosen from a month

> `<ui-date>` is a day, as the compact date picker of an iPhone: a field that says the day in the reader's words and opens a month to choose from.

Part of: [[The design system]]

`<ui-date>` (`host/web/ui/date.js`) holds a day as `YYYY-MM-DD`, `""` for none. The field says it as the reader's
language does, the one of the page ([[The pages speak German, English or Turkish]]; "8. Dez. 2026"). A press opens the month over the page,
under the field: the arrows beside its name turn it, a list chooses the year, so a birthday decades back is two
presses away. The week starts on the day it starts where the reader lives. Today is marked, the chosen day filled.
"Today" goes to today, "None" (with `optional`) leaves the day out. `min` and `max` bound what can be
chosen. `check()` says whether a field with `required` is filled, and marks it red if not.

**With the keyboard** the arrows move a day or a week, Page Up and Page Down a month, Home and End to the start and
end of the week; Enter or Space chooses, Escape closes and the keyboard is back on the field.

## Why

**With a time** (`time`) a `<ui-time>` stands beside the day, as an iPhone puts a time beside a date, and the value
is `YYYY-MM-DDTHH:MM`. A day chosen without a time takes the time it is now, on five minutes; a time chosen without
a day takes today. Example: the time of an event in the CRM's journal.

The date field of the browser looks different in every browser and like none of the widgets here; `<ui-time>`
replaced the clock of the browser for the same reason.

## See also

- [[Every app builds from the widgets of the design system]] — `<ui-time>` and the other fields

Source: host/web/ui/date.js; host/README.md, "The design system"
