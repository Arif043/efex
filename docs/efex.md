# efex

> efex composes skills into one workspace, a root, and serves it as a dashboard where the apps, their agents and a shared context of notes and files come together.

A root is a folder that lists skills as apps. Each app works only in its own subfolder and knows nothing of the others; what they share is the context of the root. efex is a program, not a skill: it holds no state of its own, everything of a root lies in the root. A host serves every app through its contract, `app.json`, and the workspace's own agent hands tasks to the agents of the apps.

## Start here

- [[efex is a composition root, not a platform]] — what efex is and what it is not
- [[A root is a folder that lists skills as apps]] — the folder everything lives in
- [[A new workspace is set up in the browser]] — `efex start` and what it asks
- [[Setting up a workspace takes five steps]] — the same by commands
- [[The dashboard has two views and a dock]] — what a person sees

## The workspace

- [[The root]] — the folder, its files and who works in it
- [[The dashboard]] — the web app people use, the service and the vault
- [[The context]] — the notes and files every app shares

## Skills as apps

- [[The host]] — serves skills through their command line and fetches their events
- [[The app contract]] — what a skill declares in `app.json`

## Work done by agents

- [[Agents]] — the workspace's agent, the apps' agents and how tasks are handed on
- [[Automations and the inbox]] — what runs by itself and where a person says yes

## Around it

- [[Signing in and security]] — accounts, sessions and where a host may stand
- [[The design system]] — one look for the workspace and every app
- [[A release is a tag on main whose number says what breaks]] — versions and what an update asks of you
