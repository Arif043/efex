# Every app has the same chat in its page

> Every app shows one chat element, `<agent-chat>`, served by the host below the app at `kit/`, and only its look is handed over.

Part of: [[Agents]]

The chat for a page lives in `host/agents/web/`. It is the same for every skill: agent and model menus, the
conversation with folded steps, questions for permission, attached files with previews, and dictation. It is one
custom element, `<agent-chat>`, written with Lit (`web/vendor/lit.js`, the official single file; no build, no npm).
The host serves the folder below every app at `kit/`, for example `kit/chat.js`.

    import "../kit/chat.js";
    const chat = Object.assign(document.createElement("agent-chat"), { base: "/apps/shop/", token, ... });

It draws into its own shadow root, so its styles and those of the page never meet. What it looks like comes in as
design tokens.

## What a page sets

- `base`, `token`: where the app is served and the key of this start.
- `welcome`, `starters`, `placeholder`: the words before the first message.
- `context`: what the page shows now, as a label under the field with a checkbox and a prefix before the message.
- `tool`: how a step of the agent is worded; `wide`, `closable`; `storage`.
- `named`, `pictured`: what an app is called and the address of its picture, by its name.

It sends `done` after every answer and `close` from the close button. `chat.suggest(text)` puts a text into the
field, `chat.ask(text)` begins a new conversation with it at once.

A page may hold several apps that each bring this file: the first one loaded names the element, the others use it.

## Behind it

The element talks to the addresses the host adds to every app: `POST chat` answers as a stream of events,
`chat/answer`, `chat/stop` and `chat/end` handle a question, a stop and the end; `chat/attach` takes files, and
`chat/memo` writes down what is spoken ([[What is spoken into the chat is written down while it is spoken]]).

## See also

- [[An app sets up its chat with its agent as the CRM does]] — every app has this chat; the CRM as the example
- [[The chat takes its look as design tokens]] — how the chat follows the page's look
- [[The host adds the chat and run addresses to every app]] — the addresses the chat uses
- [[What is spoken into the chat is written down while it is spoken]] — the microphone button
- [[Kept chats go on without a reader]] — chats the server keeps
- [[A kept chat is found by its name, its app and how it stands]] — the list of chats in a kept chat
- [[The agents kit talks to Claude Code, Codex and Pi alike]] — the service behind the element

Source: host/agents/README.md, "The chat for a page: `web/`"; host/README.md, "What the host adds to every app"
