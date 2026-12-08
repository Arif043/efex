# What can be done with a thing shows without opening it

> `<ui-actions>` gives one thing in a list its commands, as on an iPhone: a menu at a right click or a long press, buttons when it is wiped aside.

Part of: [[The design system]]

`<ui-actions>` (`host/web/ui/actions.js`) holds the thing, a row or a card, which stays as it was. Its commands are
a list, each `[value, text, kind]`; one of kind `bad` removes something and stands in red. They show:

- as a menu where the pointer is, at a right click or at a long press of a finger;
- from the keyboard with the context menu key or Shift+F10, under the thing; the keyboard goes back to it after;
- wiped to the left with a finger, as buttons at the right edge of the thing: all of them where there are three
  at most, else the first and the last. A tap beside them or on the thing closes them.

Choosing one sets `value` and fires `select`. The press that opened the commands does not also open the thing.
The menu looks as the one of `<ui-menu>`. Examples: a card of the board moves to the next column or goes, a
document takes the agent's proposal or goes.

**Opening stays the way to everything.** The commands are a shortcut to what the thing's own page or sheet offers
too; nothing is only there.

## See also

- [[Commands, news and counts float above the page]] — a menu behind a button
- [[One design system has two densities]] — the pointer of a desk, the finger of a phone

Source: host/web/ui/actions.js, menu.js; host/README.md, "The design system"
