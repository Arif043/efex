# Files are dropped where they belong

> `<ui-drop>` takes files dropped onto it, as a folder of the Files app: while they are dragged over it, it says so with a dashed line and a word.

Part of: [[The design system]]

`<ui-drop>` (`host/web/ui/drop.js`) holds a part of a page, e.g. the list of documents, and lays it out by its own
display, as if it were not there. While files are dragged over it, a dashed line in the accent goes round it with
`label` in its middle ("Drop to add"), and it carries the attribute `over`. Dropped, the files are in `files` and it
fires `files`. What is dragged inside a page, a card to another column, is no file and passes it by. `disabled`:
it takes nothing.

A drop is a shortcut: a button that chooses files stays beside it, for a touch screen and the keyboard.

## See also

- [[Work in progress shows as it runs]] — the files on their way
- [[Every app builds from the widgets of the design system]] — the other widgets

Source: host/web/ui/drop.js; host/README.md, "The design system"
