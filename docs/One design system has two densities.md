# One design system has two densities

> The same widgets are compact with a pointer, like a Mac, and larger on a touch screen, like a phone; `tokens.js` holds both.

Part of: [[The design system]]

There is one design system, not one per device. What changes between a desk and a phone is only the size of
things, decided by the kind of pointer (`@media (pointer: coarse)` in `host/web/ui/tokens.js`):

| Token | With a pointer | On a touch screen |
|---|---|---|
| `--ui-size` (text) | 13px | 17px |
| `--ui-small` | 11px | 13px |
| `--ui-row` | 40px | 50px |
| `--ui-height` (a control) | 26px | 38px |
| `--ui-radius` | 7px | 11px |
| `--ui-box` | 10px | 13px |
| `--ui-pad` | 12px | 16px |
| `--ui-knob-size`, `--ui-track`, `--ui-switch` | 18px, 4px, 36px | 28px, 5px, 51px |

A widget may change more than sizes on a touch screen: a text field, for one, drops its hairline and lies on the
`--ui-control` ground.

**What does not change.** The typeface is the system's in both (`-apple-system`, "SF Pro Text", `system-ui` and
the others in `--ui-font`). Colours are written with `light-dark()`, so they follow the scheme in force, light or
dark. No widget shows a bar to scroll by: what scrolls is moved by the wheel, the finger or the keys. A ring in
the accent shows where the keyboard is.

**The workspace's own pages are roomier at a desk.** Settings, Inbox, Automation, Backups and the other pages of
the workspace itself hold lists a person reads rather than tools a person works in, so with a pointer they set
larger sizes than an app does: `--ui-size` 15px, `--ui-small` 12.5px, `--ui-row` 54px, `--ui-height` 32px,
`--ui-radius` 9px, `--ui-pad` 18px, and `--ui-box` 18px, on one measure of 760px (`--page-width`). They are set
once, for all of these pages, in `web/static/js/styles.js`; no page sets sizes of its own. On a touch screen they
take the sizes above as they are.

This follows from who uses the workspace: one person who opens it on a phone as often as on a desktop. The
dashboard is built mobile first and responsive, with the feel of iOS.

## See also

- [[Every app builds from the widgets of the design system]] — the widgets that take these sizes
- [[The dashboard can be installed as an app on a phone]] — the phone this density is for

Source: host/README.md, "The design system" (rules); host/web/ui/tokens.js; web/static/js/styles.js (the workspace's own pages); host/web/ui/input.js (styles on a touch screen); PRODUCT.md ("Users", "Capabilities and Constraints", "Brand Commitments")
