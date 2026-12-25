# Spotlight writes a link into the field that has the cursor

> Opened while a text field has the cursor, ↩ on a note writes the link to it into that field where the cursor was.

Part of: [[The context]]

A link is the note's title in double square brackets. Linking a note should not mean leaving the field one is typing in. So Spotlight remembers that field when it
opens and can write a link back into it.

**Which field.** Before its own search field takes the cursor, Spotlight looks for the element that has it, also
through the shadow roots of the apps. It counts only a text area or an input of type text, search or url (or
without a type) that is neither disabled nor read-only.

**What the keys do on a note.**

| Key | With a field that had the cursor | Without one |
|---|---|---|
| ↩ | writes the link where the cursor was, replacing what was selected | opens the note |
| ⌘↩ (Ctrl↩) | opens the note | opens the note |
| ⇧↩ | copies the link | copies the link |

After a copy the footer says "Link copied", or "Could not copy". The footer always shows which keys do what now
("insert link" appears only when there is a field). On an app or page, ↩ opens it.

**How the page learns of it.** After writing the link, Spotlight gives the field the cursor back and fires an
`input` event on it, so the page takes the new value as if it had been typed. The new link is then marked like
every other.

## See also

- [[Spotlight finds what the workspace holds on every page]] — how the note is found
- [[Links to notes are marked wherever they are written]] — how the written link looks

Source: README.md, "Notes in an app" (Spotlight paragraph); host/README.md, "The design system" (Spotlight); host/web/ui/spotlight.js (`field`, `chose`, `insert`, `copy`, `footer`)
