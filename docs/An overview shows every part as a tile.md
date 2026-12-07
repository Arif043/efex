# An overview shows every part as a tile

> `<ui-tiles>` shows the parts of something as tiles, each saying in a few lines what is in it, as the widgets of a Home screen do; a press opens the part.

Part of: [[The design system]]

A `<ui-tile>` (`host/web/ui/tiles.js`) has an icon on a ground of the accent, a name, and a number beside it
(`badge`, red with `alert` when something is late). Its lines are the elements it holds, one per line, at most two
lines of text each; the first stands in the colour of the words, the others quieter. A tile without lines says what
`empty` gives it, e.g. "Nothing yet". With `href` it leads there, as a row does; without it, it is pressed.
Example: the overview of a customer record, with journal, follow-ups, deals and documents.

**It follows its own width.** The tiles fill it in columns of at least 210px. Where `<ui-tiles>` is narrower than
520px they stand two by two, and the name of a tile gets a line of its own under its icon and number. Like
[[A list and what is open of it stand side by side]] it measures itself, not the window, so it also gives way
where the chat beside the page takes room.

**An overview, not a list.** Tiles are for a handful of parts that each say something on their own. Many things
of one kind are rows of a group.

## See also

- [[A page stands under a large title]] — the page the overview stands on
- [[Commands, news and counts float above the page]] — the badge, the same number elsewhere

Source: host/web/ui/tiles.js; host/README.md, "The design system"
