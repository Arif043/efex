# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person who runs their own business with several skills (CRM, research, content) and two coding agents,
Claude Code and Codex. They open the workspace on a phone as often as on a desktop, to see what is there,
to give the workspace's agent a task, and to approve what automations want to do.

## Product Purpose

aios composes skills into one workspace. Each skill is an app that works only in its own folder. What the
apps share is the knowledge base of the workspace: notes in Markdown, linked into every app's folder. The
workspace shows the apps, lets its own agent hand tasks to the apps' agents, and reacts to the events the
apps report. Success: the user reaches any app or the agent in one tap and never wonders what runs by itself.

## Positioning

A composition root, not a platform: skills stay usable alone, the workspace only connects them. An app is
taken in by its contract (`app.json`) and keeps its own design.

## Operating Context

A program, not a skill: it runs on the user's own computer as a service that is always there, served on
127.0.0.1, opened in a browser. A coding agent opened in the root folder is the same workspace's agent, by `AGENTS.md`. Apps are mounted in shadow roots.
The chat is the shared one of `agentkit/web`, styled through design tokens.

## Capabilities and Constraints

- Two views: the app menu and the chat with the workspace's agent. A dock at the bottom switches between
  them and stays visible inside an open app.
- The knowledge base has a tile of its own, "Wissensbasis": all notes at the side, one note read or written,
  the graph of its links. It keeps its own accent (violet) and sets a note in a serif.
- The app menu is a grid of tiles like a phone's home screen: one per app, plus "Inbox" (with a count of
  what waits) and "Settings" (workspace name, apps, automations, runs, events).
- Automations: an event of an app, a prompt, a mode (confirm or auto), optional days and times.
- HTML, CSS and ES modules with Lit (one file in the kit), no build and no npm; Python standard library on the server.
- Responsive, mobile first.

## Brand Commitments

- The feel of iOS, as in the CRM skill: grouped backgrounds, one tint, large titles, system type.
- User-facing German words: "Eingang", "Einstellungen", "Erinnerung" (not "Wiedervorlage").

## Evidence on Hand

The CRM skill is the only app with a contract so far. Nothing else may be shown as if it existed.

## Product Principles

1. One tap to an app, one tap to the agent.
2. A person stays in the loop: what waits for a yes is always visible as a count.
3. The workspace recedes inside an app: the app's own design leads there.
4. Nothing an app does not declare is shown or invented.

## Accessibility & Inclusion

Keyboard reachable throughout, visible focus, text contrast of at least 4.5:1, motion reduced on request.
