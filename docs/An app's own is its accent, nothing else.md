# An app's own is its accent, nothing else

> An app sets `--ui-accent` and `--ui-fill`; every other colour, size and face comes from the design system.

Part of: [[The design system]]

**The two tokens an app sets.**

- `--ui-accent` colours links, marks and what is chosen.
- `--ui-fill` is the same hue where white words stand on it (`--ui-on-accent: #ffffff`), dark enough in both
  schemes for them to be read.

Without them the design system's own blue applies: `--ui-accent` `#0a64d6` light and `#3b8ef5` dark, `--ui-fill`
`#0a64d6` light and `#1f6fe0` dark.

```js
static styles = [tokens, css`:host { --ui-accent: #6b4ee6; --ui-fill: #6b4ee6; }`];
```

**What follows from the accent.** Links to notes take `--ui-link` and `--ui-link-ground`, both derived from the
accent in `tokens.js`; an app sets neither. The focus ring of every widget is the accent at 55%.

**What an app does not set.** Ink, grounds, lines, sizes, radii and the typeface are the system's. An app uses a
face or a surface of its own only where its owner asked for it. The knowledge base app is that case: its owner
chose a serif for reading notes, and it keeps a violet accent.

## See also

- [[Every app builds from the widgets of the design system]] — where the tokens are used
- [[Links to notes are marked wherever they are written]] — the link colour drawn from the accent
- [[The knowledge base app keeps its own accent and a serif for notes]] — an accent and a face asked for by the owner
- [[An app keeps to its element]] — the other side of an app's look: it stays inside its element

Source: host/README.md, "The design system" (code example, paragraph on `--ui-accent`, rules); host/web/ui/tokens.js; references/notes-design.md, "The knowledge base's own"
