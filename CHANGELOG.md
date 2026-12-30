# Changelog

What changed in efex, the newest version first. The numbers follow [Semantic Versioning](https://semver.org):
until 1.0.0 a new middle number (0.2.0) may bring a change you have to react to, and it then stands first under
**Breaking**; a new last number (0.1.1) only fixes.

## Unreleased

- **Name and password never stand in the address.** Whoever signed in before the page had finished loading found both in
  the address bar. Now the page sends nothing until it is ready.
- **A message sent early is not lost.** What was sent in the chat before the page knew its agents was dropped without a
  word. Now it goes out as soon as they are known.

## 0.1.0

The first release. What it holds:

- **One workspace for your business apps.** Apps are skills with a contract, `app.json`; they sit side by side in
  a dashboard in English, German and Turkish, on a computer and on a phone, also by its address in your own network.
- **A guided start.** `efex start` asks for a folder and opens the browser: your account, your assistant, and a talk in
  which it asks about your business and writes it down.
- **An assistant that does the work.** It hands each task to the agent of the app that is in charge, with Claude
  Code, Codex or Pi, in the dashboard, from a terminal or by voice. Chats have names, are kept and found again, and what
  you dictate is written on your own computer.
- **A context every app shares.** Notes as Markdown, each change kept as a version, and files as they came. The assistant
  checks a collection for broken links and duplicates, and a second agent reviews what it wrote.
- **Automations that ask first.** They start on events or by the clock, and what needs your yes waits in the inbox, above
  what ran in the last 24 hours and what broke.
- **What the agents used up.** Activity Monitor shows every service and agent at work, and tokens by day, automation, app and
  agent; `efex usage` shows the same. Automations can get a limit a day, after which they ask first.
- **⌘K finds everything.** Pages, apps, notes, files, your chats, and the entries of every app that names a `search`. On a
  phone the button "Search" under the tiles opens it. The last line gives what you typed to the assistant as a task.
- **A Skill Store.** The apps efex offers; an administrator sees what one brings and takes it in with a press.
- **Backups that make themselves.** Every day or every Sunday, the last of them kept, each copied into a second folder, best
  on another disk. Apps and the workspace come back from any of them. The plan is off until you switch it on.
- **Accounts, a vault and a record.** Passwords are kept as hashes only, keys are sealed and never shown.
- **Limits for agents.** With Claude Code and Codex the agent of an app cannot read the other apps' folders, and the assistant
  asks you before it takes in a skill or changes accounts, keys or backups. Pi cannot be held back like this.
- **Runs on your own machine,** macOS or Linux, as a service if you like. A workspace is one folder, and `requirements.txt`
  names the exact version of everything efex needs. `efex doctor` says what is wrong and how to put it right.
- **Skills of your own.** `efex new-skill "Reading list"` writes one that runs, with page, chat, commands, events, widget, search,
  backup and tests; `efex skill-check <folder>` tries any skill out. A design system draws lists, forms and numbers.

If you ran efex from `main` before this release:

- **`worker` is gone from `app.json`, name the command under `workers`.** Write `"workers": {"listen": ["listen"]}` where the
  contract had `"worker": ["listen"]`. An app that still names `worker` is not mounted and says so. `add --look --json` lists
  `workers`, each command as one text, and in the record a worker stands under `worker <name>`.
- **No app can be named `processes`, no account `agent`.** The host uses both itself. Give such an app another `"name"` in
  `efex.json`. An account `agent` loses its administrator's rights, so make another administrator first.
- **The model for dictation is named in `$EFEX_WHISPER_MODEL`,** no longer in `$CRM_WHISPER_MODEL`. A host fetches its own once
  (574 MB); `whisper-cli` and `ffmpeg` are not needed any more.
