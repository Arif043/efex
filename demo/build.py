"""The demo of the dashboard as a folder of static files: the workspace's own pages, the kit and the design system,
and in demo/ a server that answers from memory (web/demo). What it shows was read from a real workspace, the café
of seed.py, with the same views the host serves; nothing of this computer or of who builds it goes in.

    python3 demo/build.py --out <folder> [--app <skill folder> …]

An app comes into the demo if its contract names `frontend.demo` (host/README.md, "The demo of an app"): it is
taken into the café, its seed fills its folder, and what its page asks is read with its own command line. Any web
server can serve the folder; its index.html opens the demo.
"""
from __future__ import annotations

import argparse
import base64
import getpass
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "demo"))
sys.path.insert(0, str(HOME))  # host

import seed  # noqa: E402
import spotlight  # noqa: E402
from host.agents.claude_code import ClaudeCode  # noqa: E402
from host.agents.codex import Codex  # noqa: E402
from host.cli import Cli  # noqa: E402
from host.contract import load  # noqa: E402
from host.routes import PLACE, fill, filled  # noqa: E402
from root import Root  # noqa: E402
from version import VERSION  # noqa: E402

SHOWN_ROOT = "~/Workspaces/Café Lindenblatt"  # where the demo's workspace seems to lie
# What the vault of the café holds by name; values are never shown, not even in a real workspace.
VAULT = [{"name": "google-ai", "changed": "2026-11-02T09:14:00", "used": []},
         {"name": "roesterei.token", "changed": "2026-10-21T16:40:00", "used": []}]
# The agents the chat of the demo offers: those of the host (host/agents/__init__.py), described as the host
# describes them, with their models. They answer from web/demo/answers.js; none of them runs.
AGENTS = (ClaudeCode(("Read",)), Codex())
SKIPPED = {"index.html", "sw.js"}  # the workspace's own start and its service worker: the demo has its own start
ENV = {**os.environ, "HOST_USER": seed.AUTHOR}


def view(root: Path, *args: str) -> dict:
    done = subprocess.run([sys.executable, str(HOME / "scripts" / "efex.py"), "--root", str(root), "view", *args],
                          capture_output=True, text=True, check=True, env=ENV)
    return json.loads(done.stdout)


def folders(listed, folder: str = "") -> dict:
    """The listing of every folder of a place's files, by its path. listed(folder) gives one listing."""
    shown = listed(folder)
    found = {folder: shown}
    for inner in shown["folders"]:
        found.update(folders(listed, inner["name"]))
    return found


def texts_of(files: dict, path_of) -> dict:
    """The text of every file that is text, by its name; path_of(name) says where it lies."""
    texts = {}
    for shown in files.values():
        for file in shown["files"]:  # its name is its path below the files, folder and all
            try:
                texts[file["name"]] = Path(path_of(file["name"])).read_text(encoding="utf-8")
            except UnicodeDecodeError:
                pass  # a picture or a PDF: the demo shows it as nothing to show
    return texts


def recorded(root: Path) -> dict:
    """What the dashboard asks of the workspace, as the host would answer, keyed by its address below api/."""
    notes = view(root, "notes")
    get = {"apps": view(root, "apps"), "check": view(root, "check"), "inbox": view(root, "inbox"), "notes": notes,
           "graph": view(root, "graph"), "removed-notes": view(root, "removed"), "log": view(root, "log"),
           "vault": {**view(root, "vault"), "entries": VAULT}, "store": view(root, "store"), "backups": view(root, "backups"), "usage": view(root, "usage"),
           "about": {"version": VERSION}, "updates": {"latest": VERSION, "newer": False}, "widgets/inbox": view(root, "widget-inbox")}
    for note in notes["notes"]:
        get[f"notes/{note['id']}"] = view(root, "note", note["id"])
        versions = view(root, "history", note["id"])
        get[f"notes/{note['id']}/versions"] = versions
        for entry in versions["versions"]:
            get[f"notes/{note['id']}/versions/{entry['version'][:12]}"] = view(root, "version", note["id"], f"--text={entry['version']}")
    files = folders(lambda folder: view(root, "files", f"--folder={folder}"))
    texts = texts_of(files, lambda name: root / "context" / "files" / name)
    return {"title": seed.TITLE, "get": get, "files": files, "texts": texts, "agents": agents(), "apps": {},
            "own": [{"place": place, "picture": picture, "title": title} for place, picture, title in spotlight.OWN]}


def agents() -> list[dict]:
    """The host's agents as its chat lists them; offered in the demo even where this computer lacks one."""
    return [{**agent.describe(), "available": True} for agent in AGENTS]


# The apps.

def demo_of(app) -> dict:
    return (app.extra.get("frontend") or {}).get("demo") or {}


def opened(root: Path, name: str):
    """The contract of an app of the café and its command line, as the host starts it."""
    mount = Root(root).mount(name)
    app = load(root / mount.skill)
    return app, Cli(app, Root(root).workdir_of(mount), env={"HOST_USER": seed.AUTHOR})


def taken_in(root: Path, skill: Path) -> str:
    """The skill as an app of the café, its folder filled by the seed its contract names. Gives the app's name."""
    before = {mount.name for mount in Root(root).mounts()}
    seed.efex(root, "add", str(skill))
    name = next(mount.name for mount in Root(root).mounts() if mount.name not in before)
    app, cli = opened(root, name)
    demo = demo_of(app)
    if not demo.get("seed"):
        raise SystemExit(f"{skill} has no demo: its app.json names no frontend.demo.seed")
    said = {}  # what a step printed, by the name its "as" gives it: {name} in a later step's arguments
    for step in json.loads((app.folder / demo["seed"]).read_text(encoding="utf-8")):
        args = [PLACE.sub(lambda m: said.get(m[1], m[0]), part) for part in step["run"]]
        stdin = step.get("stdin", "")
        if step.get("stdin_base64"):
            stdin = base64.b64encode((app.folder / step["stdin_base64"]).read_bytes()).decode()
        done = cli.call(args, stdin)
        if done.returncode != 0:
            raise SystemExit(f"{name}: '{' '.join(args)}' failed: {(done.stderr or done.stdout).strip()}")
        if step.get("as"):
            said[step["as"]] = done.stdout.strip().splitlines()[0]
    return name


def at(data, path: str) -> list[str]:
    """The values a path names in what the app answered, e.g. "board.columns[].cards[].id": the first part is an
    address below api/, a [] walks a list."""
    found = [data]
    for part in path.split("."):
        key, walks = part.removesuffix("[]"), part.endswith("[]")
        found = [entry[key] for entry in found if isinstance(entry, dict) and key in entry]
        if walks:
            found = [inner for entry in found for inner in entry]
    return [str(value) for value in found]


def app_recorded(root: Path, name: str) -> dict:
    """What the page of an app asks of its server, as the host would answer, keyed by its address below api/."""
    app, cli = opened(root, name)
    routes = [route for route in app.routes if route.method == "get" and route.kind != "file"]
    get = {route.pattern: cli.json(filled(route, {})) for route in routes if not PLACE.search(route.pattern)}
    for address, source in demo_of(app).get("views", {}).items():
        route = next((route for route in routes if route.pattern == address), None)
        if route is None:
            raise SystemExit(f"{name}: frontend.demo.views names {address}, which is no GET route")
        [place] = PLACE.findall(address)
        for value in at(get, source):
            get[address.replace(f"{{{place[0]}}}", value)] = cli.json(filled(route, {place[0]: value}))
    recorded = {"get": get, "files": {}, "texts": {}}
    if app.files_list:
        recorded["files"] = folders(lambda folder: cli.json(fill(app.files_list, {"folder": folder})))
        recorded["texts"] = texts_of(recorded["files"], lambda file: cli.json(fill(app.files_open, {"name": file}))["path"])
    return recorded


# The folder.

def cleaned(data: dict, root: Path) -> dict:
    """The data with the folder of the workspace shown as SHOWN_ROOT. Refused if it names this computer or its user."""
    text = json.dumps(data, ensure_ascii=False).replace(json.dumps(str(root))[1:-1], SHOWN_ROOT)
    for told in (str(Path.home()), getpass.getuser(), tempfile.gettempdir()):
        if told and told.lower() in text.lower():
            raise SystemExit(f"The demo's data would name '{told}' of this computer")
    return json.loads(text)


def kit_in(folder: Path) -> None:
    """The kit and the design system below a folder that is served, as the host serves them below every app."""
    shutil.copytree(HOME / "host" / "agents" / "web", folder / "kit")
    shutil.copytree(HOME / "host" / "web" / "ui", folder / "ui")


def built(out: Path, skills: list[Path] = ()) -> Path:
    if out.exists() and any(out.iterdir()):
        raise SystemExit(f"{out} is not empty")
    with tempfile.TemporaryDirectory() as folder:
        root = seed.seeded(Path(folder).resolve() / "cafe")
        names = [taken_in(root, skill) for skill in skills]
        data = recorded(root)
        data["apps"] = {name: app_recorded(root, name) for name in names}
        statics = {name: opened(root, name)[0].static for name in names}
        data = cleaned(data, root)
        shutil.copytree(HOME / "web" / "static", out, dirs_exist_ok=True,
                        ignore=lambda at, names: [n for n in names if n in SKIPPED and Path(at) == HOME / "web" / "static"])
        kit_in(out)
        shutil.copytree(HOME / "web" / "demo", out / "demo", ignore=shutil.ignore_patterns("index.html"))
        shutil.copy(HOME / "web" / "demo" / "index.html", out / "index.html")
        for name, static in statics.items():
            shutil.copytree(static, out / "apps" / name, ignore=shutil.ignore_patterns("index.html", "embed.html"))
            kit_in(out / "apps" / name)
    (out / "demo" / "data.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", required=True, type=Path, help="an empty folder, made if it is not there")
    parser.add_argument("--app", action="append", default=[], type=Path, help="a skill to show as an app; may be given several times")
    given = parser.parse_args()
    print(built(given.out.resolve(), [skill.resolve() for skill in given.app]))
