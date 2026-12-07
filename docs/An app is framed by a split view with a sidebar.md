# An app is framed by a split view with a sidebar

> An app does not lay out its own frame: `<ui-split>` places its sidebar, its page and what stands beside the page, and gives way as the window narrows, as a split view of an iPad does.

Part of: [[The design system]]

The frame of an app is three places, each a child of `<ui-split>` (`host/web/ui/split.js`):

| Place | Slot | What goes there |
|---|---|---|
| the sidebar | `sidebar` | a `<ui-sidebar>` with one `<ui-sidebar-item>` per place of the app, five at most |
| the page | none | what the open place shows; it scrolls itself |
| the aside | `aside` | what stands beside the page, mostly the chat |

`aside-open` shows the aside beside the page; without it, it is hidden but stays, so a chat keeps what was
written. `aside-main` puts the aside in the middle and the page becomes a narrow rail beside it: the CRM does
this on its first page, where the chat is the page.

**As the window narrows.** Up to 1100px wide the aside lies over the page from the right edge, and the rail of
`aside-main` goes. Up to 720px the sidebar becomes the tab bar of a phone at the lower edge, the icons above their
names, and the aside covers the window. That is why a sidebar holds five places at most: a tab bar holds no more.
What does not fit lives under a place, e.g. under Settings. Heading and foot of the sidebar are not shown in the
tab bar.

**An item** leads to its `href` as a row does, or is pressed. `badge` is a number beside it, red with `alert`,
and on a phone always red, on the icon. Its icon is a `<ui-icon>`: the names say what it shows (`people`,
`calendar`), not what an app uses it for, and an app adds a missing one with `addIcons`. Every app draws
from this one set: its own `icons.js` only says which drawing a name of the app means (`customers` is `people`).

The split places and nothing else: what is inside each place draws itself and its own padding. Its widths can be
set with `--ui-sidebar-width` and `--ui-aside-width`.

## Why

Every app drew this frame anew: the CRM and the documents app a sidebar of their own, the inbox apps a list
beside a thread. The frame follows the same breakpoints everywhere only if it is one widget. The CRM's frame was
the model.

## Known limit

The breakpoints follow the window, not the element the app stands in ([[An app keeps to its element]]).

## See also

- [[Every app builds from the widgets of the design system]] — the widgets inside the frame
- [[One design system has two densities]] — the sizes of the items with a pointer and on a touch screen
- [[Every app has the same chat in its page]] — what mostly stands in the aside

Source: host/web/ui/split.js, sidebar.js, icons.js; host/README.md, "The design system"
