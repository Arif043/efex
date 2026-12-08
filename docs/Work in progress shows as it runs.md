# Work in progress shows as it runs

> What is at work shows it: `<ui-activity>` turns while nobody knows for how long, `<ui-progress>` shows how far something has come, `<ui-placeholder>` holds the place of what is still coming.

Part of: [[The design system]]

**`<ui-activity>`** (`host/web/ui/progress.js`) is the activity indicator of an iPhone: a ring of spokes that
turns, in the colour and size of the words around it. It stands beside words that say what is at work, e.g. in a
tag "The agent is researching", and then says nothing itself; alone it needs `label`. Where a person asked for less
motion it does not turn but fades in and out.

**`<ui-progress>`** shows how far something has come: `value` from 0 to 1 on a thin line, or with `ring` on a small
circle in the size of the words. Without `value` the line runs on and the ring is an activity indicator. Example:
the files dropped into the documents app, one after the other.

**`<ui-placeholder>`** (`host/web/ui/placeholder.js`) holds the place of what is still coming, as an iPhone does:
grey bars where its words will stand, so the page keeps its shape and nothing jumps when they come. A light goes
over the bars while they wait, not where a person asked for less motion. `lines` gives the lines of one thing (the
last one shorter), `rows` how many things stand under one another, `avatar` a round picture before each; `box` is
one block where a picture will stand. With `label` a screen reader hears what is coming; without it, words beside
it speak. Examples: a picture of a message while it is fetched, the first lines of a document while it is read.

## Why

Three apps had a mark of their own for "the agent works": a pulsing dot, an icon that turned and shrank. One sign
for it says the same in every app. "Loading …" as a word said that something comes, but not what or how much of it.

## See also

- [[Commands, news and counts float above the page]] — a toast says what just happened, once it happened
- [[Every app builds from the widgets of the design system]] — the other widgets

Source: host/web/ui/progress.js; host/web/ui/placeholder.js; host/README.md, "The design system"
