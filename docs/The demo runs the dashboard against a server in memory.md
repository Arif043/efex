# The demo runs the dashboard against a server in memory

> The demo is the dashboard as it is, handed a server that answers from memory: a folder of static files any web server can serve, with a made-up café in it, where nothing a visitor does reaches a host or is kept.

Part of: [[The dashboard]]

`python3 demo/build.py --out <folder> [--app <skill> …]` makes it. Run it with the requirements
(`uv run --with-requirements requirements.txt python demo/build.py …`): the café's workspace needs `cryptography`.

- **The café.** `demo/seed.py` makes a workspace with the same commands a person or an agent would use: notes in folders, linked as the Zettelkasten wants them, files of the context, automations, and in the inbox an approval and a notice. Everything in it is made up; the notes are written by one of the café.
- **What the host would show.** The build reads the café with the views the host serves (`view apps`, `view notes`, `view note <id>`, …) into `demo/data.json`, keyed by the address below `api/`. The folder of the workspace is shown as `~/Workspaces/Café Lindenblatt`; the build refuses data that names this computer, its user or its temporary folder.
- **The apps.** `--app <skill>` takes an app into the café whose contract names `frontend.demo`: its seed fills its folder with its own command line, and its GET routes are read as the host would answer them, into `apps` of `demo/data.json`. Its static files come below `apps/<name>/`, with the kit and the design system as the host serves them there.
- **The pages.** The workspace's own pages, the kit (`kit/`) and the design system (`ui/`) are copied as they are; only the start is the demo's (`web/demo/start.js`), with a band that says it is a demo.

The start hands the dashboard `DemoServer` (`web/demo/server.js`) as its server ([[A page asks the server it is handed]]):

- It answers what was recorded. The notes are kept in memory (`web/demo/notes.js`) and their list, links, backlinks, graph and search are worked out again after every change, so writing, adding, renaming, moving and removing a note show as in a workspace.
- An approval or notice that is answered leaves the inbox; an automation is paused and resumed; the home screen keeps its arrangement while the page is open.
- The chat offers the host's agents, Claude Code and Codex with their models, as the host describes them (Codex's models as the build's computer lists them). Whichever is chosen, it streams prepared answers, chosen by the words of the message (`web/demo/answers.js`), in the events of the host's stream.
- What a demo cannot do — an account, a key in the vault, an app taken in, a file added, a call — is refused with "Not possible in the demo."
- An app is answered from what was read of it. What its page runs goes to the app's own demo module, which changes those answers as its command line would, and its page hears of the change; without one, the app only shows.
- An address it does not know is said in the console, so a page that asks for something new is noticed.

Opened again, the page shows the café as it was.

## Why

A page that shows the real dashboard says more than a picture of it, and needs no host, no account and no agent that runs on somebody's behalf. Because the pages are the workspace's own, the demo follows every change of the dashboard when it is built again.

Source: demo/seed.py, demo/build.py; web/demo/; host/README.md (The demo of an app)
