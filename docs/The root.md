# The root

> Everything about the folder that composes skills into a workspace: what lies in it, who writes what, and how it is set up.

Part of: [[efex]]

## What efex is

- [[efex is a composition root, not a platform]] — skills stay usable alone, the workspace only connects them
- [[efex holds no state of its own]] — everything of a workspace lies in its root

## The folder and its apps

- [[A root is a folder that lists skills as apps]] — `efex.json` and the files beside it
- [[A root keeps the skills of its apps in _skills]] — copies from a folder, a ZIP or Git; `add` and `update`
- [[Every app works only in its own folder]] — why apps cannot disturb each other
- [[One skill can run as several apps that each say what they are for]] — `clone` and `describe`
- [[A running host follows the apps the root names]] — no restart after `add`, `clone` or `remove`

## What agents read

- [[An agent reads AGENTS.md of its folder and every folder above]] — the rule the layout follows
- [[The workspace's agent starts in a folder of its own]] — `_agent/` beside the apps
- [[efex writes the marked blocks of AGENTS.md, the user writes the business]] — who owns which text

## Getting started

- [[A new workspace is set up in the browser]] — `efex start` and what it asks
- [[Backups are made by themselves and copied to a second place]] — `backup-plan`, what stays, what to do after a loss
- [[A workspace says what it lacks and how to put it right]] — `doctor`
- [[Setting up a workspace takes five steps]] — `init`, `add`, the business, accounts, the service
