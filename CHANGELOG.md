# Changelog

What changed in efex, the newest version first. The numbers follow [Semantic Versioning](https://semver.org):
until 1.0.0 a new middle number (0.2.0) may bring a change you have to react to, and it then stands first under
**Breaking**; a new last number (0.1.1) only fixes.

## Unreleased

- **Breaking: `worker` is gone from `app.json`, name the command under `workers`.** Write
  `"workers": {"listen": ["listen"]}` where the contract had `"worker": ["listen"]`; the name is yours to choose, in
  lower case. An app that still names `worker` is not mounted and says so. In the record a worker's entries now stand
  under `worker <name>`, and `add --look --json` lists `workers`, each command as one text, where it had `worker`.
- **Breaking: no app can be named `processes`.** The address `/processes` now belongs to the host. A workspace with an
  app of that name gives it another one in `efex.json` (`"name"`).
- **Security: the agent of an app no longer reads the other apps' folders.** Claude Code and Codex could read every file you
  can, so a mail or web page an agent read might have talked it into opening another app's data. The other apps, efex's own
  store, the accounts, the backups and the key of the vault are now closed to it. Pi cannot be held back like this.
- **Security: some commands need your yes when an agent runs them.** Taking in or updating a skill, changing accounts, keys,
  backups or limits, and starting a dashboard now wait in the inbox. At a terminal nothing changes.
- **Security: no account can be called `agent`.** The host calls its own agents so, and an administrator of that name would
  have lent them its rights. Such an account loses its administrator's rights; give them to another one.
- **Security: another account can no longer stop or answer in your chat,** even if it knows the chat's name.
- **Fixed: the chat shows on a phone in your own network.** Opened by the computer's address (`http://192.168.…:8400`), the
  page of the workspace's agent stayed empty, and so did the chat in every app: a browser offers what the chat used for the id
  of a conversation only over HTTPS or on the computer itself. The chat now makes the id without it. Copying a link in
  Spotlight and the sign-in command of the setup had the same cause and work there too.
- **Fixed: the cross that closes the chat is a cross again**, and the pencil, the alarm clock and the handshake show all their strokes.
- **Fixed: "New chat" and "Chats" stay in sight on a phone.** The head of the workspace's chat was wider than the screen, and the
  settings and other pages stood with their right edge outside it. The agent is now shown by its logo alone where it is narrow.
- **Backups make themselves.** The page Backups makes one every day or every Sunday, keeps the last of them and copies each
  into a second folder, best on another disk; `backup-plan` does the same from a terminal. What was missed is made up for,
  and what went wrong waits in the inbox. It is off until you switch it on.
- **⌘K finds what your apps hold.** Beside pages, apps and notes, Spotlight now finds customers, cards or posts of every app
  that names a `search` in its `app.json`, your chats by what was said in them, and the files of the context.
- **See what your agents used up.** Activity Monitor has a second view, "Usage": tokens by day, by automation, by app and by
  agent, with what Claude Code reckons they would cost. A run says its own tokens. `efex usage` shows the same.
- **Automations get a limit a day.** Set how many tokens they may use; then those that run by themselves ask in the inbox
  first. It is off until you set it.
- **The inbox shows the last day.** Under what waits stands what ran in the last 24 hours, what did not get done and which
  apps something broke in.
- **`efex doctor` says what is wrong and how to put it right.** It looks at Python, the agents and their sign-in, the accounts,
  the apps, the vault, the dashboard, the disk and the last backup, and changes nothing.
- **`efex new-skill "Reading list"` writes a skill that runs.** With page, chat, commands, events, widget, search, backup and
  tests, to be changed into your own. `efex skill-check <folder>` tries any skill out and says what a workspace would stumble over.
- **An app nobody has used yet is no failed backup.** Some apps refuse to save before their first use; the backup now says
  "Holds nothing yet" instead of being incomplete every night.
- **An installation is the same tomorrow.** `requirements.txt` names the exact version of everything efex needs, so an update
  of somebody else's package reaches you only with a new efex.
- **An app can keep several background services running.** An `app.json` names them under `workers`, each by a
  name: `{"listen": ["listen"], "sync": ["sync", "--every=60"]}`. Each is a process of its own, noted in the record
  under its name (`worker sync`), and a line of its own in the Activity Monitor, stopped and started apart from the
  others.
- **Activity Monitor ("Systemanzeige"): see what your apps keep running.** A new tile for administrators lists every
  background service of an app and every agent at work or waiting, with processor, memory, process number and how long it
  runs; efex itself stands first. The table sorts by any column and looks again every three seconds. Stop a service,
  start it again or restart it, and end an agent or a run that hangs: the conversation of an agent that waited is kept,
  a run that was ended is reported to its app as failed, and every such step is noted in the record with your name.
  Spotlight finds the page by its name.
- **Context resumes an interrupted edit.** Find the original brief with `note-audit --runs` and recover
  verified pre-edit text with `note-audit --since RUN --before "Title"`. Guarded writes keep separate
  versions. The agent checks saved work and flags conflicting edits before continuing.
- **Context checks the previous wording before an edit.** `note-health "Title"` supplies the original text,
  references and revision. `note-write --if-revision` rejects a stale revision. The reviewer now requests
  missing comparison text, and cleanup advice distinguishes equal wording from equal applicability.
- **Context can trace a decision and check a collection.** Choose **Check** beside search to find broken links,
  duplicate titles, long notes and notes without connections. Ask the agent to compare sources, explain links,
  identify open questions or propose a cleanup. The host checks for new structural issues after an answer.
  A title shared by several files now requires disambiguation before a command can edit a note by title or id.
- **A chat still knows you after a break.** The chat in an app's page began a new conversation when nobody wrote for 15
  minutes: the agent no longer knew the messages above. Now the pause only ends the agent's process, and the next message
  goes on in the same conversation, as the chat with the workspace's agent already did. A chat nobody went on with for a
  day begins anew.
- **The gallery of widgets shows them side by side.** "Add widgets …" opened one long column with much empty room. Now the
  widgets of an app stand in a grid, each with its whole title under it and its sizes as small drawings; a press on a widget or
  on its plus adds it. In a number widget a long value is written smaller and long words are cut instead of running over its title.
- **Fixed: an app whose title comes per language no longer empties the home screen.** An `app.json` with
  `"title": {"en": …, "de": …}` was taken in, but the home screen and the settings then drew nothing. The workspace now
  reads such a title in the reader's language, as it does for widgets and events.
- **Chats you find again.** A chat with the workspace's agent is no longer listed by how its first message begins: after
  the first answer an agent names it in a few words. Each chat shows the apps that worked in it and how it stands (working,
  waits for you, failed). A new chat shows the four chats used last to go on with; "Chats" shows all of them by day, with a
  field that searches their names and what was said. Removing a chat moved into a menu at the end of its row. The name
  costs one short question per chat to the agent that answered it, asked with its quickest model (Haiku, Luna) and without tools.
- **Turkish, and a language to choose.** The workspace, the chat, the context, the sign-in page and the pushes of a call now speak
  Turkish beside German and English. Settings, Display, "Language" chooses one for this browser; without a choice it is the
  browser's own, as before. Dates and numbers are written as where the reader lives. A skill's pages take the language from
  `kit/language.js` and keep their words in `locales/`, looked up by Lit's `@lit/localize`.
- **Dictation in the chat.** The microphone button writes the words into the message field while they are spoken, and
  Enter sends them. Speech recognition now comes with efex (`pywhispercpp` in `requirements.txt`) and uses a stronger
  model, `large-v3-turbo`: a host fetches it once when it starts (574 MB, into `~/.cache/whisper/`). `whisper-cli` and
  `ffmpeg` are no longer needed, and a model of your own is named in `$EFEX_WHISPER_MODEL` instead of
  `$CRM_WHISPER_MODEL`. The sound still never leaves the computer of the host.
- **About efex.** The settings end with the version of efex and a button that looks for a newer release; from a terminal: `updates`.
  GitHub is asked only then, and nothing is installed by itself.
- **A Skill Store.** A new tile shows the apps efex offers, all side by side or by category; an administrator sees what an app brings and takes it in
  with a press. From a terminal: `store` and `store-add <name>`. The catalog comes with efex for now.
- **Automations at a glance.** The page of the automations says at the top how they stand, with a ring of how many of the last runs did
  their task. Only a run that was not done, failed or is at work is marked; the list shows a few runs till all are asked for, or only
  those that were not done. A long prompt and a long answer show their first lines, the rest on a press, so the history of an
  automation stands on the first screen. "Remove automation" moved to the foot of the page.
- **One size for every page of the workspace.** Settings, Inbox, Users, Vault, Files and Record take the larger words, higher rows and
  rounder boxes that Backups and Automation had, on one width; on a phone all of them take the sizes of a touch screen.
- **Long words in the design system.** `<ui-more>` cuts words that may be long after their first lines and shows the rest on a press.
- **Drawings in the design system.** `<ui-ring>`, `<ui-meter>`, `<ui-columns>` and `<ui-days>` draw numbers for every app:
  how many of a whole, one share, what things are made of, the days something happened. `<ui-card>` takes a line under
  its title (`detail`) and is the box alone without a title.
- **Backups.** A new page, Backups, and the commands `backup`, `backups`, `backup-restore` and `backup-remove` save
  the data of every app, the context and what else the workspace keeps into `_backups/` and bring an app or the
  workspace back to a copy. An app takes part by
  naming `backup.save` and `backup.restore` in its `app.json`; one that names none is shown as not saved. The page says at a glance how
  safe the data is and draws the size of each backup, what it is made of and on which days one was made. What an app has to say
  about its copy (a line `NOTE: …`) is shown, and one app that refuses does not keep the others from coming back.
- **The assistant asks about your business.** The setup no longer has a form with fixed questions: the assistant leads
  a talk, asks what fits your business and writes it down. You can still write it yourself, under Settings too.
- The setup shows each assistant with its logo and whether it is installed and signed in; the command to sign in can be
  copied.
- `business --write` takes the text with `--line` as well, and writing it ends the setup.

## 0.1.0

The first release with a number. What it holds:

- **One workspace for your business apps.** Apps are skills with a contract, `app.json`; they sit side by side in
  a dashboard in English and German, on a computer and on a phone.
- **A guided start.** `efex start` asks for a folder and opens the browser: your account, your assistant, your
  business.
- **An assistant that does the work.** It hands each task to the agent of the app that is in charge, with Claude
  Code, Codex or Pi, in the dashboard, from a terminal or by voice.
- **A context every app shares.** Notes as Markdown, each change kept as a version, and files as they came.
- **Automations that ask first.** They start on events or by the clock, and what needs your yes waits in the inbox.
- **Accounts, a vault and a record.** Passwords are kept as hashes only, keys are sealed and never shown.
- **Runs on your own machine,** macOS or Linux, as a service if you like. A workspace is one folder.
