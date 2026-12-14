# An app sets up its chat with its agent as the CRM does

> Every app has a chat built into its page, where a person talks with the agent of its skill; the CRM shows how to set it up.

Part of: [[Agents]]

A chat with the skill's agent is part of every app, not an extra. The element and what is behind it are the same
for every app ([[Every app has the same chat in its page]]). An app adds only what is its own, in one file. In the CRM,
this file is `web/static/js/chat_setup.js`:

- **Look.** The tokens refer to the app's own CSS variables (`var(--panel)`, `var(--accent)` …), so the chat follows
  the app between light and dark ([[The chat takes its look as design tokens]]).
- **Words.** `welcome`, `starters` and `placeholder` are in the app's language, all translated with `t()`. The
  CRM's starters are what someone opening it would ask: "What is due today?", "Who should I get in touch with?", or
  a conversation note to paste in.
- **What is open.** `context` returns the record shown on the page as a label and as a prefix
  (`[Open record in the frontend: <id> <name>]`), so the agent knows which customer is meant. The person can untick it.
- **After an answer.** `@done` reloads the app's data, since the agent may have changed it. `@close` closes the chat.

The file exports one part, `chatPart(wide)`. It is an `<aside slot="aside">` holding the `<agent-chat>`:

    export const chatPart = (wide) => html`<aside id="chat" slot="aside" aria-label="Chat"><agent-chat ?wide=${wide}
      closable .base=${host.base} .tokens=${TOKENS} .context=${openRecord} .starters=${STARTERS.map(t)}
      .welcome=${WELCOME()} .placeholder=${t("…")} @done=${reload} @close=${…}></agent-chat></aside>`;

## Where it stands in the page

The page places the chat in the aside of its split view ([[An app is framed by a split view with a sidebar]]):
`<ui-split ?aside-open=${!app.chatClosed} ?aside-main=${first}>`. On the first page the chat *is* the page
(`wide`, `aside-main`). On the other pages it stands beside the content. A button at the foot of the sidebar
("Chat beside the page") shows it and hides it again.

Other parts of the page can hand a text to the chat with `chat.suggest(text)`. When something on the page changes
what the chat refers to (another record opened), the page calls `requestUpdate()` on the element.

## See also

- [[Every app has the same chat in its page]] — the element every app uses
- [[The host adds the chat and run addresses to every app]] — the addresses behind the chat
- [[Agents work on three levels]] — whose agent the chat talks to

Source: crm skill, web/static/js/chat_setup.js and web/static/js/app.js
