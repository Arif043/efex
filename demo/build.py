"""The demo of the dashboard as a folder of static files: the workspace's own pages, the kit and the design system,
and in demo/ a server that answers from memory (web/demo). What it shows was read from a real workspace, the café
of seed.py, with the same views the host serves; nothing of this computer or of who builds it goes in.

    python3 demo/build.py --out <folder>

Any web server can serve the folder; its index.html opens the demo.
"""
from __future__ import annotations

import argparse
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

import seed  # noqa: E402

SHOWN_ROOT = "~/Workspaces/Café Lindenblatt"  # where the demo's workspace seems to lie
# What the vault of the café holds by name; values are never shown, not even in a real workspace.
VAULT = [{"name": "google-ai", "changed": "2026-11-02T09:14:00", "used": []},
         {"name": "roesterei.token", "changed": "2026-10-21T16:40:00", "used": []}]
# The agent the chat of the demo offers; its answers come from web/demo/answers.js.
AGENT = {"name": "demo", "label": "Agent", "logo": "claude", "available": True, "keeps_running": False, "asks": False,
         "models": [{"id": "", "label": "Demo"}]}
SKIPPED = {"index.html", "sw.js"}  # the workspace's own start and its service worker: the demo has its own start


def view(root: Path, *args: str) -> dict:
    done = subprocess.run([sys.executable, str(HOME / "scripts" / "aios.py"), "--root", str(root), "view", *args],
                          capture_output=True, text=True, check=True, env={**os.environ, "HOST_USER": seed.AUTHOR})
    return json.loads(done.stdout)


def folders(root: Path, folder: str = "") -> dict:
    """The listing of every folder of the context's files, by its path."""
    shown = view(root, "files", f"--folder={folder}")
    found = {folder: shown}
    for inner in shown["folders"]:
        found.update(folders(root, inner["name"]))
    return found


def recorded(root: Path) -> dict:
    """What the dashboard asks of the workspace, as the host would answer, keyed by its address below api/."""
    notes = view(root, "notes")
    get = {"apps": view(root, "apps"), "check": view(root, "check"), "inbox": view(root, "inbox"), "notes": notes,
           "graph": view(root, "graph"), "removed-notes": view(root, "removed"), "log": view(root, "log"),
           "vault": {**view(root, "vault"), "entries": VAULT}, "widgets/inbox": view(root, "widget-inbox")}
    for note in notes["notes"]:
        get[f"notes/{note['id']}"] = view(root, "note", note["id"])
        versions = view(root, "history", note["id"])
        get[f"notes/{note['id']}/versions"] = versions
        for entry in versions["versions"]:
            get[f"notes/{note['id']}/versions/{entry['version'][:12]}"] = view(root, "version", note["id"], f"--text={entry['version']}")
    files = folders(root)
    texts = {}
    for shown in files.values():
        for file in shown["files"]:  # its name is its path below the files, folder and all
            texts[file["name"]] = (root / "context" / "files" / file["name"]).read_text(encoding="utf-8")
    return {"title": seed.TITLE, "get": get, "files": files, "texts": texts, "agent": AGENT}


def cleaned(data: dict, root: Path) -> dict:
    """The data with the folder of the workspace shown as SHOWN_ROOT. Refused if it names this computer or its user."""
    text = json.dumps(data, ensure_ascii=False).replace(json.dumps(str(root))[1:-1], SHOWN_ROOT)
    for told in (str(Path.home()), getpass.getuser(), tempfile.gettempdir()):
        if told and told.lower() in text.lower():
            raise SystemExit(f"The demo's data would name '{told}' of this computer")
    return json.loads(text)


def built(out: Path) -> Path:
    if out.exists() and any(out.iterdir()):
        raise SystemExit(f"{out} is not empty")
    with tempfile.TemporaryDirectory() as folder:
        root = seed.seeded(Path(folder).resolve() / "cafe")
        data = cleaned(recorded(root), root)
    shutil.copytree(HOME / "web" / "static", out, dirs_exist_ok=True, ignore=lambda at, names: [n for n in names if n in SKIPPED and Path(at) == HOME / "web" / "static"])
    shutil.copytree(HOME / "host" / "agents" / "web", out / "kit")
    shutil.copytree(HOME / "host" / "web" / "ui", out / "ui")
    shutil.copytree(HOME / "web" / "demo", out / "demo", ignore=shutil.ignore_patterns("index.html"))
    shutil.copy(HOME / "web" / "demo" / "index.html", out / "index.html")
    (out / "demo" / "data.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", required=True, type=Path, help="an empty folder, made if it is not there")
    print(built(parser.parse_args().out.resolve()))
