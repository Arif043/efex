# A list and what is open of it stand side by side

> `<ui-list-detail>` puts a list and what is open of it side by side, and shows only one of them where it is narrow, as an iPad and an iPhone do.

Part of: [[The design system]]

The list goes into the slot `list`, what is open of it is the content of `<ui-list-detail>`
(`host/web/ui/listdetail.js`). Examples: the parts of a customer record and the part that is open, the chats of
an inbox and the chat that is open.

**It follows its own width, not the window's.** Narrower than 680px it shows one column and carries the attribute
`narrow`, so the styles of the app can follow it too. Then `open` decides: the detail when something is open,
otherwise the list. The detail brings its own way back, mostly the `back` of a `<ui-page>`
([[A page stands under a large title]]). Because it measures itself, it gives way also where the chat beside the
page takes room, not only on a phone; the widgets that follow the window cannot ([[An app keeps to its element]]).

**Two ways to stand.**

- Without `fill` the two stand in the page and the page scrolls. The list stays at the top while the detail
  scrolls past: a record with its parts.
- With `fill` the element takes the height of its place and each column scrolls itself, with a line between: an
  inbox with its chats.

The width of the list is set with `--ui-list-width`, the gap with `--ui-list-gap`.

## See also

- [[An app is framed by a split view with a sidebar]] — the frame around it
- [[One design system has two densities]] — the sizes inside it

Source: host/web/ui/listdetail.js; host/README.md, "The design system"
