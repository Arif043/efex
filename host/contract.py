"""The contract of an app: <skill>/app.json says what a host needs to show the skill in a browser.

Its command line, the routes that map an address to a command, the commands a page may run, the
check after an agent's answer and what its agent is told. The host never imports code of the skill."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

FILE = "app.json"
NAME = re.compile(r"[a-z][a-z0-9-]{0,30}")
KNOWN = ("name", "title", "cli", "workdir", "static", "routes", "commands", "check", "chat", "events", "workers", "files", "connect", "lifecycle", "webhooks", "secrets", "widgets", "backup", "search")
FOLDER = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.-]{0,40}")  # one folder below the working directory
ORIGIN = re.compile(r"(https|wss)://[a-z0-9.-]+(:\d+)?")  # another server a page may talk to: no path, no wildcard
ENV = re.compile(r"[A-Z][A-Z0-9_]{0,60}")  # a variable of the environment a secret is given in
TEMPLATES = ("number", "list")  # how a host draws a widget from what its command prints (widgets.py)
SIZES = ("small", "medium", "large")  # 2×2, 4×2 and 4×4 tiles of a home screen
KINDS = ("run", "file")  # run: the command prints JSON. file: it prints {"path": …}, the file is handed back


class HostError(Exception):
    """Something a caller did wrong or an app cannot do. Its text is shown to the user."""


@dataclass(frozen=True)
class Route:
    method: str        # "get" or "post"; "hook" for a webhook, which takes both
    pattern: str       # e.g. customers/{id}
    args: tuple        # command and arguments, with {placeholders}
    kind: str          # one of KINDS
    admin: bool = False  # only an administrator may ask it, e.g. for what may hold other people's data
    upload: bool = False  # the body is a file: the host holds it while the command runs and names it {path} and {name}


@dataclass(frozen=True)
class Secret:
    env: str           # the variable its commands find the value in, e.g. VIZYON_BLOG_KEY
    title: object = ""  # what it is, for people: a text, or one per language


@dataclass(frozen=True)
class Widget:
    """A small view of an app on a home screen: the host draws it after a template from what its command prints."""
    name: str          # lower case, as an app's
    title: object      # what it shows, for people: a text, or one per language
    template: str      # one of TEMPLATES
    sizes: tuple       # some of SIZES, the first is where it begins
    run: tuple         # the command; it prints JSON as the template asks


@dataclass(frozen=True)
class App:
    folder: Path                 # the skill
    name: str
    title: str
    cli: tuple                   # how its command line is started; "python" is this interpreter
    workdir_option: str          # the option that names the working directory, e.g. --root
    static: Path                 # files of its frontend
    routes: tuple = ()
    commands: frozenset = frozenset()   # what a page may run through POST run
    check: tuple = ()            # exit code 0: nothing open. Otherwise its output is open work for the agent
    advice: str = ""
    check_lines: str = ""        # a pattern: only matching lines of the output count as open work
    attached: str = ""           # told to the agent with attached files, e.g. how to keep one
    env: str = ""                # a variable that names the working directory to the agent's commands
    tools: tuple = ()            # what its agent may use without a question, beyond its command line and reading
    subagents: str = ""          # a folder of the skill with subagents its agent may hand work to (subagents.py)
    delegates: bool = False      # its agent hands work to other apps: it is told the host's address and key
    events_read: tuple = ()      # prints {"events": [...], "cursor": n} for what came after {cursor}
    on_mounted: tuple = ()       # called when the app comes into a host; takes {url}: the address the app calls when it has something new, {hooks}, {log}, and what the composer adds (told)
    on_unmounted: tuple = ()     # called when it leaves: nobody is to be called any more
    files_list: tuple = ()       # prints what lies in {folder}: folders and files, for a page that shows files
    files_open: tuple = ()       # prints {"path": …} of the file {name}
    workers: dict = field(default_factory=dict)  # name -> a command the host keeps running beside itself, e.g. one that listens
    event_types: dict = field(default_factory=dict)  # type -> {"title", "args": {name: text|id|date|number|bool}}
    check_fresh: bool = False    # the agent is told only what its answer opened, not what was open before
    extra: dict = field(default_factory=dict)  # everything else, e.g. icon and pages, for a dashboard
    connect: tuple = ()          # other servers its pages may talk to, e.g. wss://voice.example.com
    instructions: str = ""       # what its agent is to know, written into the folder it starts in (instructions.py)
    agent_folder: str = ""       # a folder below the working directory the agent starts in; empty: the working directory
    on_tick: tuple = ()          # called every minute and when the app has something new: prints the runs it orders (orders.py)
    on_result: tuple = ()        # called with {id} when an ordered run ended; what came of it is on standard input
    webhooks: tuple = ()         # addresses anybody outside may call, each with the command that answers (hooks.py)
    files_add: tuple = ()        # takes the file at {path} into {folder} under {name}: a page may add files (shelf.py)
    secrets: dict = field(default_factory=dict)  # name -> Secret: values the composer keeps for the app, e.g. a key (cli.py)
    widgets: tuple = ()          # Widget: small views of the app a home screen may show (widgets.py)
    backup_save: tuple = ()      # writes a copy of everything the app keeps into the empty folder {folder}
    backup_restore: tuple = ()   # brings the app back to the copy that lies in {folder}
    search: tuple = ()           # prints what the app holds for the words {text}, for a search over all apps (finding.py)


def _route(entry: dict) -> Route:
    method = next((m for m in ("get", "post") if m in entry), None)
    kind = next((k for k in KINDS if k in entry), None)
    if not method or not kind or not isinstance(entry[kind], list):
        raise HostError(f"Route {entry!r} needs 'get' or 'post' and a list under 'run' or 'file'")
    if entry.get("upload") is True and (method != "post" or kind != "run"):
        raise HostError(f"Route {entry!r}: only a 'post' that runs a command takes an upload")
    return Route(method, str(entry[method]).strip("/"), tuple(str(part) for part in entry[kind]), kind, entry.get("admin") is True,
                 entry.get("upload") is True)


def _webhooks(path: Path, given) -> tuple:
    if not isinstance(given or {}, dict) or not all(isinstance(args, list) and args for args in (given or {}).values()):
        raise HostError(f"{path}: 'webhooks' maps an address like 'telegram/{{account}}' to the command that answers it")
    return tuple(Route("hook", str(pattern).strip("/"), tuple(str(part) for part in args), "run") for pattern, args in (given or {}).items())


def _origins(path: Path, given) -> tuple:
    wrong = [origin for origin in given or [] if not ORIGIN.fullmatch(str(origin))]
    if wrong:
        raise HostError(f"{path}: 'connect' takes addresses like https://example.com or wss://example.com, not {wrong}")
    return tuple(given or [])


def _secrets(path: Path, given) -> dict:
    """name -> Secret. A name is lower case, as an app's; the variable upper case."""
    found = {}
    for name, entry in (given or {}).items() if isinstance(given or {}, dict) else [("", None)]:
        if not NAME.fullmatch(str(name)) or not isinstance(entry, dict) or not ENV.fullmatch(str(entry.get("env", ""))):
            raise HostError(f"{path}: 'secrets' maps a name in lower case to {{\"env\": \"A_VARIABLE\", \"title\": …}}, not {name!r}")
        found[name] = Secret(entry["env"], entry.get("title") or name)
    return found


def _widgets(path: Path, given) -> tuple:
    found = []
    for entry in given or []:
        if not isinstance(entry, dict) or not NAME.fullmatch(str(entry.get("name", ""))) or entry.get("template") not in TEMPLATES \
                or not isinstance(entry.get("run"), list) or not entry["run"]:
            raise HostError(f"{path}: a widget needs a 'name' in lower case, a 'template' ({', '.join(TEMPLATES)}) and the command under 'run', not {entry!r}")
        sizes = tuple(entry.get("sizes") or SIZES[:1])
        if not set(sizes) <= set(SIZES):
            raise HostError(f"{path}: the sizes of the widget '{entry['name']}' are some of {', '.join(SIZES)}, not {list(sizes)}")
        found.append(Widget(entry["name"], entry.get("title") or entry["name"], entry["template"], sizes, tuple(str(part) for part in entry["run"])))
    if len({widget.name for widget in found}) < len(found):
        raise HostError(f"{path}: two widgets have one name")
    return tuple(found)


def _workers(path: Path, data: dict) -> dict:
    """name -> command, for every command the app keeps running, one or several, each by a name of its own."""
    if "worker" in data:
        raise HostError(f"{path}: 'worker' is gone. Name the command under 'workers', by a name of its own: "
                        "{\"listen\": [\"listen\"]}.")
    several = data.get("workers") or {}
    if not isinstance(several, dict) or not all(NAME.fullmatch(str(name)) and isinstance(args, list) and args for name, args in several.items()):
        raise HostError(f"{path}: 'workers' maps a name in lower case to the command that keeps running, "
                        "e.g. {\"listen\": [\"listen\"], \"sync\": [\"sync\", \"--every=60\"]}")
    return {name: tuple(str(part) for part in args) for name, args in several.items()}


def _backup(path: Path, given) -> tuple:
    """(save, restore), or two empty commands for an app that names none. One without the other is refused: a
    copy nobody can bring back helps nobody."""
    if given is None:
        return (), ()
    commands = [given.get(name) for name in ("save", "restore")] if isinstance(given, dict) else [None, None]
    if not all(isinstance(args, list) and args and any("{folder}" in str(part) for part in args) for args in commands):
        raise HostError(f"{path}: 'backup' needs the commands 'save' and 'restore', each a list that takes the folder "
                        "as {folder}, e.g. [\"backup\", \"--to={folder}\"]")
    return tuple(tuple(str(part) for part in args) for args in commands)


def _search(path: Path, given) -> tuple:
    if given is None:
        return ()
    if not isinstance(given, list) or not any("={text}" in str(part) for part in given):
        raise HostError(f"{path}: 'search' is a command that takes the words inside an option, e.g. [\"search\", \"--text={{text}}\"]")
    return tuple(str(part) for part in given)


def _folder(path: Path, given) -> str:
    if given and not FOLDER.fullmatch(str(given)):
        raise HostError(f"{path}: 'chat.folder' is the name of one folder below the working directory, not {given!r}")
    return str(given or "")


def _current(path: Path, chat: dict, events: dict) -> None:
    if "subscribe" in events or "unsubscribe" in events:
        raise HostError(f"{path}: 'events.subscribe' and 'events.unsubscribe' are gone. Name the commands under "
                        "'lifecycle', as 'onMounted' and 'onUnmounted'.")
    if "preamble" in chat:
        raise HostError(f"{path}: 'chat.preamble' is gone. Name the text 'chat.instructions': the host writes it into "
                        "AGENTS.md of the folder the agent starts in.")


def _read(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise HostError(f"{path} cannot be read: {error}") from None


def load(folder: Path) -> App:
    """Reads and checks <folder>/app.json. A defect names the field, so the author of the skill can fix it."""
    path = folder / FILE
    data = _read(path)
    missing = [key for key in ("name", "cli", "static") if not data.get(key)]
    if missing or not NAME.fullmatch(str(data.get("name", ""))):
        raise HostError(f"{path}: 'name' (lower case), 'cli' and 'static' are needed, missing or wrong: {missing or ['name']}")
    check, chat = data.get("check") or {}, data.get("chat") or {}
    events, files, lifecycle = data.get("events") or {}, data.get("files") or {}, data.get("lifecycle") or {}
    _current(path, chat, events)
    return App(folder, data["name"], data.get("title") or data["name"], tuple(data["cli"]),
               (data.get("workdir") or {}).get("option", ""), folder / data["static"],
               tuple(_route(entry) for entry in data.get("routes") or []), frozenset(data.get("commands") or []),
               tuple(check.get("run") or []), check.get("advice", ""), check.get("lines", ""),
               chat.get("attached", ""), (data.get("workdir") or {}).get("env", ""),
               tuple(str(tool) for tool in chat.get("tools") or []), str(chat.get("subagents") or ""),
               chat.get("delegates") is True, tuple(events.get("read") or []), tuple(lifecycle.get("onMounted") or []),
               tuple(lifecycle.get("onUnmounted") or []), *(tuple(files.get(name) or []) for name in ("list", "open")),
               _workers(path, data),
               events.get("types") or {},
               check.get("fresh") is True,
               {key: value for key, value in data.items() if key not in KNOWN},
               _origins(path, data.get("connect")), str(chat.get("instructions") or ""), _folder(path, chat.get("folder")),
               tuple(str(part) for part in lifecycle.get("onTick") or []), tuple(str(part) for part in lifecycle.get("onResult") or []),
               _webhooks(path, data.get("webhooks")), tuple(files.get("add") or []), _secrets(path, data.get("secrets")),
               _widgets(path, data.get("widgets")), *_backup(path, data.get("backup")), _search(path, data.get("search")))
