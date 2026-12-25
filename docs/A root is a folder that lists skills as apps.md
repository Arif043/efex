# A root is a folder that lists skills as apps

> A root is one folder: `efex.json` names its apps, each app is a skill working in a subfolder, and beside them lie the context, the agents' files and the stores efex keeps.

Part of: [[The root]]

Every workspace is a root. Which folder is the root: `--root`, otherwise `$EFEX_DIR`, otherwise the current
folder. `init` creates one (`efex.py --root <folder> init --title "<name>"`).

What lies in a root:

| In the root | What it is | Written by |
|---|---|---|
| `efex.json` | the apps: which skill, working in which folder, and for an app beside another of the same skill its title and purpose. Also the automations, when the agent may call and which voice it has | efex only |
| `AGENTS.md` | what every agent working here reads: the context (a marked block) and the business. `CLAUDE.md` is a link to it | efex and the user |
| `_agent/` | the folder the workspace's agent starts in, with an `AGENTS.md` of its own | efex and the host |
| `context/notes/` | the notes of the context: one Markdown file per note, in folders | through efex and by people |
| `context/notes/.git` | one version for every change of a note; made the first time a note changes, if Git is on the computer | efex only |
| `context/files/` | the files of the context as they came, in folders, without versions | through efex and by people |
| `efex.sqlite` | the inbox, the runs of automations, what the agents used up, the agent's calls, the events that arrived, the sealed entries of the vault | efex only |
| `accounts.sqlite` | who may sign in to the dashboard: hashes, nothing readable | `users` and the app Users |
| `_skills/<name>/` | the skills of the apps, one copy each; nothing outside is served | `add` and `update` only |
| `_backups/<id>/` | the backups: one folder per app that was saved, `_workspace` for what efex itself keeps, and `backup.json` | `backup`, each app through its own command |
| `<folder>/` per app | the working directory of that skill, with a link `context` to `context/` of the root | that skill only |

An app in `efex.json` has a name (lower case letters, digits and hyphens, none of the first parts of the host's own addresses such as `api` or `kit`, since it is the app's place on the dashboard), the folder of its skill
(`_skills/<name>`), its working directory relative to the root or absolute, and optionally a title and a
purpose. `add <skill> [<working directory>]` takes a skill in from a folder, a ZIP or a Git repository
([[A root keeps the skills of its apps in _skills]]); it refuses one without `app.json`. `remove <name>`
unhooks an app and leaves its folder and data where they are.

## See also

- [[A root keeps the skills of its apps in _skills]] — how a skill comes in and is updated
- [[Every app works only in its own folder]] — what the per-app folders mean
- [[efex holds no state of its own]] — why all of this lies in the root
- [[Every app shares the context of the root]] — the `context/` folder and its links
- [[An agent reads AGENTS.md of its folder and every folder above]] — why the files lie where they lie

Source: README.md, table "In the root"; lib/root.py; `efex.py add --help`
