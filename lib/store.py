"""The Skill Store: the apps efex offers, as a catalog. A catalog is a JSON file, {"apps": [...]}; each entry names
an app (the name in its app.json), what people read of it, and its source: what 'add' takes, the address of a Git
repository or a folder beside the catalog. An entry without a source is announced and cannot be taken yet.

Today the catalog is the file store/catalog.json that comes with efex; $EFEX_STORE names another one. It is meant
to be read from efex's repository on GitHub later: only catalog_file() knows where it comes from."""
from __future__ import annotations

import json
import os
from pathlib import Path

import skills
from root import NAME, Root, RootError

HOME = Path(__file__).resolve().parent.parent
CATALOG = HOME / "store" / "catalog.json"
ENV = "EFEX_STORE"


def catalog_file() -> Path:
    given = os.environ.get(ENV)
    return Path(given).expanduser().resolve() if given else CATALOG


def offered() -> list[dict]:
    """The entries of the catalog, each as the store shows it. One that cannot be an app is left out."""
    file = catalog_file()
    try:
        entries = json.loads(file.read_text(encoding="utf-8")).get("apps", [])
    except (OSError, ValueError, AttributeError) as error:
        raise RootError(f"The catalog of the Skill Store cannot be read ({file}): {error}") from None
    found = []
    for entry in entries:
        if not isinstance(entry, dict) or not NAME.fullmatch(str(entry.get("name", ""))) or not entry.get("title"):
            continue
        found.append({"name": entry["name"], "title": entry["title"], "description": entry.get("description", ""),
                      "category": str(entry.get("category", "")), "icon": str(entry.get("icon", "")),
                      "colour": str(entry.get("colour", "")), "source": str(entry.get("source", "")).strip()})
    return found


def entry_of(name: str) -> dict:
    found = next((entry for entry in offered() if entry["name"] == name), None)
    if found is None:
        raise RootError(f"The Skill Store offers no app '{name}'. See 'store'.")
    return found


def source_of(entry: dict) -> str:
    """What 'add' takes for this entry: a Git address as it is, a folder or a ZIP as a path beside the catalog."""
    source = entry["source"]
    if not source:
        raise RootError(f"'{entry['name']}' is announced in the Skill Store, but cannot be taken yet.")
    return source if skills.is_git(source) else str((catalog_file().parent / source).resolve())


def view(root: Root) -> dict:
    """What the page of the store shows: every entry, whether it can be taken, and the apps of the root that run it."""
    users = {}
    for mount in root.mounts():
        users.setdefault(mount.skill, []).append(mount.name)
    return {"apps": [{**{key: value for key, value in entry.items() if key != "source"}, "available": bool(entry["source"]),
                      "installed": users.get(f"{skills.FOLDER}/{entry['name']}", [])} for entry in offered()]}
