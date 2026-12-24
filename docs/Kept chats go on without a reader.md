# Kept chats go on without a reader

> In a kept chat the agent works to the end even when the page that asked is closed, and the chat goes on where it stopped after the host started anew.

Part of: [[Agents]]

A host may be given a keeper (`keeping.py`, `serve(..., keeper=…)`). For the apps it names, the host hands it every
message of a person, what the agent answered (its events, the text in one piece) and the session the agent answered
under. So a chat goes on where it stopped after the host started anew. efex keeps the chats with the agent of the
workspace, in the root's store.

## Whose chat it is

A chat belongs to the account that began it. In a kept chat:

- `GET chat/info` says `"kept": true`;
- `GET chat/list` lists the chats of the account;
- `GET chat/turns?chat=…` gives what was said;
- `POST chat/remove` removes one.

The chat page shows the chats used last before the first message of a new chat, and all of them under "Chats"
([[A kept chat is found by its name, its app and how it stands]]).

## The answer does not hang on the page

The answer in a kept chat does not depend on the page that asked (`answers.py`). The agent works to the end when the
page is loaded anew, closed or cut off; only `chat/stop` stops it. While an answer is coming, `chat/turns` and
`chat/list` say `"running": true`, and `POST chat/join` reads it from its beginning, on any device of the account.

The chat of an app that is not kept ends its answer with its reader.

## See also

- [[Every app has the same chat in its page]] — the chat these addresses serve
- [[A kept chat is found by its name, its app and how it stands]] — what the list of chats shows
- [[The host adds the chat and run addresses to every app]] — the full list of chat addresses
- [[Everyone who signs in shares the same data and agents]] — accounts on one host

Source: host/README.md, "Chats that are kept" and "What the host adds to every app"
