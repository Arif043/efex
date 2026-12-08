# What went wrong stays until it is dealt with

> `<ui-banner>` says what went wrong at the foot of an app, over its page, and stays there until the next try worked or it is closed; what only went well is a `<ui-toast>` that goes by itself.

Part of: [[The design system]]

`<ui-banner>` (`host/web/ui/banner.js`) lies at the foot of the nearest positioned element, in the middle, with a
red ring and a mark of warning. It shows `text`; without text it is not there, so an app sets the text when a
command fails and takes it away when the next one works. Its × fires `close`. What the element holds stands after
the words, e.g. a button "Try again". `kind="ok"` is for what is done and should still be read. A screen reader
hears it at once. `--ui-banner-bottom` lifts it, e.g. above the field to answer in of a conversation.

**Banner, toast or note.**

- A `<ui-toast>` says what went well and goes by itself ([[Commands, news and counts float above the page]]).
- A `<ui-banner>` says what went wrong and stays, as the page under it can still be used.
- A `<ui-note>` stands in the page, where the problem is: in a sheet, beside the field that is wrong.

## Why

Every app drew the same floating note of its own, each with its own shadow and its own distance from the edge.

## See also

- [[Every app builds from the widgets of the design system]] — the other widgets

Source: host/web/ui/banner.js; host/README.md, "The design system"
