# The chat takes its look as design tokens

> The shared chat `<agent-chat>` draws in its own shadow root and is styled only through design tokens the page hands it.

Part of: [[The design system]]

Every skill uses the same chat, one custom element, `<agent-chat>` (`host/agents/web/chat.js`). It draws into its
own shadow root, so its styles and those of the page never meet. What it looks like is handed over as design
tokens.

**How a page sets them.** The property `tokens` sets them as variables on the element: `fillInk` becomes
`--chat-fill-ink`. A value may be a variable of the page, such as `"var(--accent)"`, so the chat follows the page
in light and dark. A page may also set the variables in its own style sheet. Without a token the default applies.

```js
const chat = Object.assign(document.createElement("agent-chat"), { base: "/apps/shop/", token,
  tokens: { accent: "#17604a", fill: "#17604a", round: "8px" }, welcome: { title: "What is on?" } });
```

**The tokens.**

| Token | Is |
|---|---|
| `panel`, `sunk`, `material` | surfaces: menus and previews, the message field and quiet buttons, the back of a menu |
| `ink`, `muted`, `line` | text, secondary text, hairlines |
| `accent`, `accentSoft` | links and quiet buttons, the focus ring |
| `fill`, `fillInk` | the send button and the user's messages, and the text on them |
| `warnSoft`, `bad`, `badSoft` | notes of the check, errors |
| `radius`, `round`, `shadow`, `font` | corners of notes, corners of buttons and the field, what floats, the typeface |

The background is not the chat's: it shows the element it stands in.

Links to notes are marked in the chat as well, in its field and in its messages. Where the design system's link
tokens are not set, its accent stands in.

## See also

- [[Every app has the same chat in its page]] — where this chat appears
- [[An app's own is its accent, nothing else]] — the same idea for the widgets
- [[Links to notes are marked wherever they are written]] — links in the chat

Source: host/agents/README.md, "The chat for a page: `web/`"; PRODUCT.md, "Operating Context"; host/README.md, "The design system" (links in the chat); host/web/ui/links.js (`linkStyles`)
