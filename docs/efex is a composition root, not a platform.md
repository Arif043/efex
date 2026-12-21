# efex is a composition root, not a platform

> efex only connects skills into one workspace; every skill stays usable on its own and keeps its own design.

Part of: [[The root]]

efex composes skills into one workspace and serves it. It does not replace the skills or wrap them in a
framework of its own:

- **Skills stay usable alone.** The workspace only connects them. A skill is taken in by its contract,
  `app.json`, and nothing else of it is required.
- **The host never imports code of a skill.** It reads `app.json` and calls the skill's command line, one
  process per request. So two skills cannot disturb each other, and a skill may be written in any language.
- **A skill carries none of the host.** The host is part of efex and depends on nothing of any skill.
- **An app keeps its own design.** Inside an app the workspace recedes and the app's own design leads.

efex itself is a program, not a skill. It runs on the user's own computer as a service, served on
127.0.0.1 and opened in a browser. What it adds on top of the apps:

- a dashboard that shows every app,
- an agent of the workspace that hands tasks to the agents of the apps and connects their results,
- reactions to the events the apps report (automations),
- the context every app shares: notes and files.

The aim, as the product description puts it: the user reaches any app or the agent in one tap and never
wonders what runs by itself.

## See also

- [[A root is a folder that lists skills as apps]] — the folder efex composes
- [[app.json is the contract between a skill and a host]] — the one thing a skill must bring
- [[The host reaches a skill only through its command line]] — why skills cannot disturb each other
- [[efex holds no state of its own]] — the other half of "a program, not a platform"

Source: PRODUCT.md, "Product Purpose", "Positioning", "Operating Context"; README.md, opening; host/README.md, opening
