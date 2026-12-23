# The host adds the chat and run addresses to every app

> Besides the routes of its contract, every app gets from the host the same addresses under `api/` for its chat, its page commands and its files.

Part of: [[The host]]

| Address under `api/` | What |
|---|---|
| `GET chat/info` | the agents, whether speech recognition is there, the app's own fields |
| `POST run` | a command of `commands`: `{command, positional, options, stdin}` |
| `POST chat` | a message to the agent, answered as a stream of events (see `agents/README.md`) |
| `POST chat/answer`, `chat/stop`, `chat/end` | answer a permission question, stop the answer, end the conversation |
| `GET chat/list`, `chat/turns`, `POST chat/remove`, `chat/join` | the kept chats of the account, what was said in one, remove one, read the answer that is coming |
| `POST chat/attach`, `chat/file` | a file for the chat (the body), and that file again for a preview |
| `POST chat/memo` | what was spoken, as sound of 16 kHz in 16-bit numbers, answered with its text (`speech.py`: whisper.cpp on this computer) |

The chat of `agents/web/` is served below every app at `kit/`, e.g. `kit/chat.js`, and the widgets of the design system below `ui/`.

## Rules for these addresses

- Every call under `api/` needs a session; static files need none ([[Nobody uses a host without an account]]).
- After each answer of the agent the host runs the app's `check`; open work goes back to the agent once ([[A check after every answer gives the agent one more turn]]).
- Fields of `app.json` the host does not read itself (`icon`, `image`, `frontend`, pages) are passed on unread under `app` in `api/chat/info`, for a dashboard.
- The sign-in page shows `favicon.png` of the app at the root as its icon, if that app serves one.
- Outside the apps, `GET /health` answers `{"ok": true}`.

## See also

- [[Every app has the same chat in its page]] — the chat these addresses serve
- [[Kept chats go on without a reader]] — what `chat/list`, `chat/turns` and `chat/join` are for
- [[Routes map addresses under api to commands]] — the app's own addresses beside these

Source: host/README.md, "What the host adds to every app", "The contract", "Signing in"
