# Commands, news and counts float above the page

> What lies above a page for a moment is the design system's: a menu of commands behind a button (`<ui-menu>`), a line that says what just happened (`<ui-toast>`), and a number beside something (`<ui-badge>`).

Part of: [[The design system]]

**`<ui-menu>`** (`host/web/ui/menu.js`) is a button with a menu of commands, as the pull-down menu of a Mac or
the menu behind "…" on an iPhone. The items are a list, each `[value, text, kind]`; one of kind `bad` removes something and
stands in red. A choice sets `value` and fires `select`. The menu is a popover of the browser: it lies above
everything, and a click beside it or Escape closes it. Anchor positioning holds it under its button and turns it
where it would leave the window. The arrow keys, Home and End move in it. Opened by the keyboard, the keyboard goes
into it; opened by a click, it stays on the button until the down arrow is pressed. After a choice or Escape it is
back on the button.

**`<ui-toast>`** (`host/web/ui/toast.js`) says at the upper edge what just happened, "Saved", and goes by itself
after a moment, later while the pointer is on it. Then it fires `close` and whoever holds it takes the text away.
A screen reader hears it. It is only for what matters little and shows elsewhere too: what must not be missed is a
`<ui-note>` in the page or a `<ui-sheet>`.

**`<ui-badge>`** (`host/web/ui/badge.js`) is a number beside something: follow-ups beside a customer, cards in a
column. Red with `alert`: something is late. A sidebar item draws its own
([[An app is framed by a split view with a sidebar]]).

## Why

Each app drew these anew: the CRM had a menu of its own that it placed by script, a toast with a timer and pills
for counts. A menu in particular has to work with the keyboard and a screen reader, which is done once here.

## See also

- [[Every app builds from the widgets of the design system]] — the other widgets
- [[An app keeps to its element]] — a popover lies above the page, yet it stays inside the app's element

Source: host/web/ui/menu.js, toast.js, badge.js; host/README.md, "The design system"
