# app.json is the contract between a skill and a host

> A skill describes itself in one file, `app.json` in the skill folder, and any host can serve it from that file alone.

Part of: [[The app contract]]

The host reads `app.json` instead of importing code ([[The host reaches a skill only through its command line]]). `name` (lower case), `cli` and `static` are required; a defect names the field, so the author of the skill can fix it. efex refuses to add a skill without `app.json`.

| Field | In short | Detailed in |
|---|---|---|
| `name`, `title` | lower-case name (also what tool lines in the chat call the command line); title shown to people | |
| `description` | one sentence on what the app is for, read by a composing host and its agent | [[One skill can run as several apps that each say what they are for]] |
| `cli` | how the command line starts, relative to the skill folder; `"python"` is the host's interpreter | [[The host reaches a skill only through its command line]] |
| `workdir.option`, `workdir.env` | the option naming the working directory (e.g. `--root`); a variable for the agent's commands | |
| `static` | folder of the frontend, served at the app's address | [[The frontend of an app is a module that is mounted]] |
| `routes` | addresses under `api/`, each mapped to a command | [[Routes map addresses under api to commands]] |
| `commands` | what a page may run through `POST api/run` | [[Free text goes inside an option, never as a bare argument]] |
| `check` | `run`, `lines`, `advice`, `fresh`: open work after an agent's answer | [[A check after every answer gives the agent one more turn]] |
| `chat.instructions`, `chat.folder` | what the agent is to know, written into `AGENTS.md` of the folder it starts in; a folder below the working directory to start in | [[An agent reads AGENTS.md of its folder and every folder above]] |
| `chat.attached`, `chat.tools`, `chat.delegates` | told with attached files; tools allowed without a question; `true` gives the commands `HOST_URL` and `HOST_TOKEN` | [[A task across apps is split and handed on piece by piece]] |
| `chat.subagents` | a folder of the skill (by convention `agents`) with subagents | [[A skill brings its subagents as Markdown files]] |
| `events` | `read` and `types` of the events the app keeps | [[Apps keep their events and the host fetches them after a cursor]] |
| `lifecycle` | `onMounted`, `onUnmounted`, `onTick`, `onResult` | [[The lifecycle tells an app when it comes into a host and when it leaves]] |
| `workers` | commands started and ended with the host, each by a name: `{"listen": ["listen"], "sync": ["sync", "--every=60"]}`; each must end on a plain kill | [[The lifecycle tells an app when it comes into a host and when it leaves]] |
| `webhooks` | addresses anybody outside may call, each with the command that answers | [[Webhooks are served without a sign-in and checked by the app]] |
| `connect` | other servers the app's pages may talk to (`https` or `wss` and a host) | [[The frontend of an app is a module that is mounted]] |
| `files` | `list`, `open`, optional `add`: commands through which a page shows the app's files and may add one | [[Files are listed, opened and added only through the app]] |
| `secrets` | values the composer keeps for the app, e.g. a key, each given in an environment variable the contract names | [[The vault keeps keys sealed and shows no value]] |
| `backup` | `save` and `restore`: commands that write a copy of everything the app keeps into a folder they are given, and bring it back | [[Every app writes its own backup into a folder it is given]] |
| `search` | a command that finds what the app holds for the words it is given, e.g. `["search", "--text={text}"]`, for a search over all apps | [[Spotlight finds what the workspace holds on every page]] |
| `widgets` | small views of the app on the home screen, each a command and a template (`number`, `list`) | [[A widget shows an app on the home screen after a template]] |

`image` names a square picture below `static` for the app's tile, without rounded corners; `icon` names a drawing a host may use when there is no picture. Everything else (`icon`, `image`, `frontend`, pages) is passed on unread under `app` in `api/chat/info`, for a dashboard.

Fields that are gone are refused with a hint: `events.subscribe` and `events.unsubscribe` became `lifecycle.onMounted` and `onUnmounted`, `chat.preamble` became `chat.instructions`.

## See also

- [[The host reaches a skill only through its command line]] — why a file and not code
- [[Every app works only in its own folder]] — the working directory the contract names

Source: host/README.md, "The contract: app.json in the skill folder"; README.md, "Setting a workspace up"; host/contract.py
