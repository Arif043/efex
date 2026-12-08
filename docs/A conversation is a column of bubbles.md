# A conversation is a column of bubbles

> A conversation is the design system's: `<ui-messages>` holds what was said as `<ui-bubble>`s, as Messages on an iPhone, `<ui-composer>` is the field to answer in, and `<ui-avatar>` shows whom it is with.

Part of: [[The design system]]

**`<ui-messages>`** (`host/web/ui/messages.js`) holds the bubbles, the oldest at the top. It scrolls itself and goes
to the newest when a message comes or goes; `end()` takes it there too. A screen reader hears it as a log.

**`<ui-bubble>`** is one message. What it holds is what was said; the slot `media` takes what came with it, a
picture or a voice note, above the words. `out`: sent from here, at the right in the colour of the app; otherwise
it came in, at the left. Under it stands a small line: `meta` (the time, "sending") after `by` in bold (who wrote
it, "Agent"). `bad`: it went wrong, in red. Where the conversation is narrow a bubble takes more of its width.

**`<ui-composer>`** is the field to answer in, growing with what is written, and the round button that sends; ⌘ or
Ctrl with Enter sends too. It fires `input` as it is written and `send`. The slot `above` takes a line over the
field, e.g. a draft of the agent to keep or drop, `below` one under it, e.g. when what is sent goes out.

**`<ui-avatar>`** (`host/web/ui/avatar.js`) is the round picture of a person, else the first letters of the name
(two at most). The slot `badge` takes a small mark at its lower right, e.g. the logo of the platform a message
came from.

## Why

The inbox of messengers and the one of Instagram each drew their bubbles, their field and their round pictures
anew, line for line the same. A conversation is the same everywhere, so it is drawn once.

## See also

- [[A list and what is open of it stand side by side]] — the list of conversations beside the one that is open
- [[Every app builds from the widgets of the design system]] — the other widgets

Source: host/web/ui/messages.js, avatar.js; host/README.md, "The design system"
