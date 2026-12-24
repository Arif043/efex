# Spotlight finds notes and apps on every page

> On every signed-in page of the host one field finds apps and pages by their name and notes by their words.

Part of: [[The context]]

**Where.** On every page the host serves to someone signed in, the dashboard and each app opened alone. No app does
anything for it: `kit/session.js` puts `<ui-spotlight>` (`host/web/ui/spotlight.js`) into the page once.

**Keys.** ⌘K or Ctrl+K opens it everywhere; `/` opens it only where nothing is being typed (not in an input, a
text area, a select or editable text). ↑ ↓ choose, ↩ opens, Esc closes, and a click outside the box closes too.

**Asking the host.** After typing rests for 180 ms the element asks
`GET /spotlight?text=&language=`. The answer is `{items: [{kind, title, detail, open, picture}]}`; an answer that
comes after a newer question is dropped. What is found is decided by the composer's `finder`
(`serve(..., finder=)`); without one the host finds nothing. In efex that finder is `lib/spotlight.py`:

- **Apps and pages first, at most 5.** The workspace's own pages by their English, German or Turkish name (Context,
  Inbox, Automation, Files, Skill Store, Vault, Backups, Record, Activity Monitor, Users, Settings), then the apps by title, name or purpose. An app's
  detail line is its purpose.
- **Then notes, at most 8,** found by their words; the detail line is an excerpt.
- Empty words find nothing, and a root that cannot be read finds nothing rather than failing the page.

**Opening.** Each item carries an address of the workspace's page, `/<app>` or `/_notes/n/<id>` for a note, so
an app opened alone leads there too. The dashboard takes it in the page, as a new entry of its history, so it
stays as it is ([[Every place of the dashboard is a path with a way back]]); elsewhere the address is loaded.

The labels follow the language of the page ([[The pages speak German, English or Turkish]]), and the page asks
the server in it. A page is found by its name in any of the three and shown in the one asked.

## See also

- [[Spotlight writes a link into the field that has the cursor]] — what ↩ on a note does while typing
- [[The host adds the chat and run addresses to every app]] — other things every app gets without asking

Source: README.md, "Notes in an app" (Spotlight paragraph); host/README.md, "The design system" (Spotlight) and the `GET /spotlight` row; lib/spotlight.py; host/web/ui/spotlight.js
