# Things side by side stand in a table

> `<ui-table>` shows things side by side in columns, as a table of a Mac: a head of names, alternating rows, numbers at the right, sorted by a press on a name.

Part of: [[The design system]]

`<ui-table>` (`host/web/ui/table.js`) takes its columns, each `{ label, num }`, and its rows, each a list of cells.
A cell is what it shows, or `{ show, by }`: what it shows and what it is sorted by. A column with `num` holds
numbers: at the right, in figures of one width. With `sortable` a press on a column's name sorts by it, a second
press the other way, and the head says so to a screen reader. Where it is wider than its place, e.g. on a phone, it
scrolls sideways.

**Drawn into the page.** Unlike the other widgets the table has no shadow of its own: it draws itself into the
element, and its look comes with it into the page that holds it. So what stands in a cell, a link or a mark of the
app, keeps the styles the app gave it.

Example: the tables of a research report, a comparison of offers sorted by price.

**A table or rows.** Many things of one kind with a few facts each are rows of a group; a table is for things
compared fact by fact, column by column.

## See also

- [[Every app builds from the widgets of the design system]] — rows and groups

Source: host/web/ui/table.js; host/README.md, "The design system"
