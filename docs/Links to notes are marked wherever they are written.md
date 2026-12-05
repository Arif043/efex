# Links to notes are marked wherever they are written

> A link to a note looks the same in every field of every app, in the notes and in the chat, without an app doing it.

Part of: [[The knowledge base]]

**What counts as a link.** Two brackets, a title without brackets or line breaks, two brackets
(`/\[\[[^\[\]\n]+\]\]/g` in `host/web/ui/links.js`).

**In fields.** `ui-text` and `ui-input` mark a link as it is typed. A text field cannot colour part of its own
words, so a layer lies behind it (`linkLayer`) holding the same text in the same type, its words unseen, with a
ground drawn under each link. The field above stays as it is, with its caret and its selection; the layer follows
it when it scrolls. A field whose value is not drawn by a template calls `refresh(field)` to draw its layer again.
The writing field of the knowledge base app uses the same layer.

**In text that is only shown.** An app takes `marked(text)` from `ui/links.js`, which puts each link in a
`<mark class="ui-link">`, and adds `linkStyles` to its styles. Spotlight shows the detail lines of what it finds
this way.

**In the chat.** The chat marks links in its field and in what is written in it.

**The look is the design system's.** The words take `--ui-link`, what lies under them `--ui-link-ground`, both in
`tokens.js` and derived from the accent: the accent itself, and the accent mixed at 22% into transparency. A ring
of the same ground widens the mark without moving a letter. An app sets neither token; it changes them only by its
accent. Where the tokens are not set, as in the chat with a look of its own, the accent of the design system
stands in.

## See also

- [[An app's own is its accent, nothing else]] — where the link colour comes from
- [[Spotlight writes a link into the field that has the cursor]] — the quickest way to write one
- [[An app resolves the links to notes in its own texts]] — what such a link means to an app's agent

Source: host/README.md, "The design system" (paragraph on links to notes); README.md, "Notes in an app"; host/web/ui/links.js; host/web/ui/input.js; host/web/ui/tokens.js; web/static/js/notes/note.js (`writing`)
