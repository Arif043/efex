# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person who runs their own business with several skills (CRM, research, content) and two coding agents,
Claude Code and Codex. They open the workspace on a phone as often as on a desktop, to see what is there,
to give the workspace's agent a task, and to approve what automations want to do.

## Product Purpose

efex composes skills into one workspace. Each skill is an app that works only in its own folder. What the
apps share is the context of the workspace: notes in Markdown and files as they came, linked into every app's
folder. The workspace shows the apps, lets its own agent hand tasks to the apps' agents, and reacts to the events
the apps report. Success: the user reaches any app or the agent in one tap and never wonders what runs by itself.

## Positioning

A composition root, not a platform: skills stay usable alone, the workspace only connects them. An app is
taken in by its contract (`app.json`) and keeps its own design.

## Operating Context

A program, not a skill: it runs on the user's own computer as a service that is always there, served on
every address of the computer (this computer and its LAN), opened in a browser or installed from it as an app on a phone. A coding agent opened in `_agent/` of
the root is the same workspace's agent, by `AGENTS.md`. Apps are mounted in shadow roots. The chat is the shared
one of the host (`host/agents/web/`, served to every app below `kit/`), styled through design tokens. Every
control comes from the host's design system (`host/web/ui/`).

## Capabilities and Constraints

- Two views: the app menu and the chat with the workspace's agent. A dock at the bottom switches between them
  and holds every app that was started. Inside an app it is hidden by default and comes up when the pointer
  meets the bottom edge; on a device without a pointer it stays. Settings offer "Always in sight" and "Always
  hidden".
- The app menu is a grid of tiles like a phone's home screen: one per app, with the number of points its check
  reports, plus eight tiles of the workspace: Context ("Kontext"), Inbox (with a count of what
  waits), Automation, Files, Vault, Record and Activity Monitor (administrators only), Users and Settings. Tiles can be dragged and
  put into folders; an app's tile has a menu with "Clone", "Name and purpose" and "Remove".
- The context has a tile of its own, with a segmented control "Notes | Files | Agent" ("Notizen | Dateien | Agent")
  under its title. Agent: the chat with the workspace's agent fills the middle; it is the same conversation as the
  chat that can stand beside the notes. Notes: all notes at the side, one note read or written, the graph of its links. Files: every folder as a tree
  at the side, as the notes have it; the open file fills the middle (a PDF at the width of its page, a picture, the
  start of a text) under a line with its name, its folder, a way to open it in a new tab and to remove it. Files are
  added with "+", into a folder by its own "+", or dropped onto the list or a folder; "+" also takes a whole folder,
  and a dropped folder comes with every folder in it; a file is dragged onto a folder
  to move it. Folders are made and stay, empty or not. A file or folder is removed only after a question, since
  files keep no versions. The
  app keeps its own accent (violet) and sets a note in a serif.
- The tile Files shows the files the apps keep; the files of the context are shown in the context app.
- Spotlight on every page that is signed in (⌘K, Ctrl+K, "/", or "Search" under the tiles), with "Ask the assistant"
  as its last line: notes by their words, apps and pages by their
  name; with a text field focused it writes the link `[[Title]]` into it. Links to notes are marked wherever they
  are written.
- Automations: started by events of apps, by the clock or by hand; a prompt; a mode (confirm or auto); optional
  days and times. A call rings the dashboard like a phone, also on a closed phone through Web Push.
- What the agents use is counted by app and automation; above a limit a day, automations that run by themselves ask
  first. The inbox shows the last 24 hours under what waits.
- HTML, CSS and ES modules with Lit (one file in the kit), no build and no npm. The command line uses Python's
  standard library only; the host serves with FastAPI and uvicorn.
- Responsive, mobile first.

## Brand Commitments

- The feel of iOS: grouped backgrounds, one tint, large titles, system type.
- User-facing German words: "Eingang", "Einstellungen", "Erinnerung" (not "Wiedervorlage").
- Three languages, German, English and Turkish: a person chooses one in the settings, else it is the browser's.

## Evidence on Hand

The apps with a contract in use today: CRM (twice: "CRM" and "CRM Privat"), Kanban, Kommunikation,
Recherche, Instagram, Vizyon-Blog and Marketing. Nothing else may be shown as if it existed.

## Product Principles

1. One tap to an app, one tap to the agent.
2. A person stays in the loop: what waits for a yes is always visible as a count.
3. The workspace recedes inside an app: the app's own design leads there.
4. Nothing an app does not declare is shown or invented.

## Accessibility & Inclusion

Keyboard reachable throughout, visible focus, text contrast of at least 4.5:1, motion reduced on request.
