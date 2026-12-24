# A kept chat is found by its name, its app and how it stands

> The kept chats are not a menu of first lines: each has a name an agent gave it, the apps that worked in it and how it stands, the last ones stand before a new chat, and all of them are searched.

Part of: [[Agents]]

A person looks for "the thing with the blog post", not for the words a message began with. So a kept chat
([[Kept chats go on without a reader]]) is listed with what tells it apart.

## What a chat is listed with

- **A name.** Until the first answer is there, a chat is called by how its first message begins, cut after whole
  words. Then the host asks an agent once for at most six words in the language of the chat (`keeping.named`). The
  agent is the one that answered the chat, else the next that takes turns, with its quickest model (Claude Code:
  Haiku; Codex: the newest Luna of its catalog) and without its tools (`AgentChat.aside`), so naming a chat reads
  nothing and changes nothing. The page hears of the name over `/changes`.
- **Its apps.** The apps whose agents worked in it ([[An agent that works for another is shown in that one's chat]]),
  read from the `handed` events of its answers. The row shows the picture of the first one, and all by name.
- **How it stands.** `working` while an answer is coming, `waiting` while that answer stands at a question,
  `failed` if the last answer ended in an error or with work the check still found open. A chat that is simply
  done says nothing.
- **When it was last used**, as short as its day allows: the time today, the weekday in the week before, else the date.

A store of before learns the apps and the state of its chats from what was said in them, when efex first opens it.
Their names stay as they were until their next answer.

## Where the chats stand

- **Before the first message of a new chat** the four chats used last stand under the welcome, to go on with.
- **"Chats"** shows all of them in place of the conversation, under the day they were last used (today,
  yesterday, the last 7 days, earlier), with a field that searches their names and what was said
  (`GET chat/list?find=…`). Escape goes back.
- **Removing** a chat is behind the menu at the end of its row, out of reach of a press that only wants to open it.

## See also

- [[Kept chats go on without a reader]] — what a host keeps of a chat, and whose it is
- [[Every app has the same chat in its page]] — the element that shows the list
- [[The agents kit talks to Claude Code, Codex and Pi alike]] — `aside`, the question beside the conversations

Source: host/README.md, "Chats that are kept"; host/agents/web/history.js, listed.js; lib/chats.py
