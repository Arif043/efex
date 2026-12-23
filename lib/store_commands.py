"""Commands for the Skill Store (store.py): list what it offers, and take one of its apps into the workspace. An
app of the store comes in exactly as any other, through 'add': the store only knows where it lies."""
from __future__ import annotations

import argparse

import commands
import skills
import store
from apps import spoken
from root import Root


def listed(root: Root, args) -> None:
    here = {entry["name"]: entry["installed"] for entry in store.view(root)["apps"]} if root.exists() else {}
    for entry in store.offered():
        state = f"here: {', '.join(here[entry['name']])}" if here.get(entry["name"]) else "" if entry["source"] else "not yet"
        print(f"{entry['name']}: {spoken(entry['title'])}. {spoken(entry['description'])}" + (f" ({state})" if state else ""))
    print("\nTake one into the workspace: store-add <name>")


def add(root: Root, args) -> None:
    source = store.source_of(store.entry_of(args.name))
    git = skills.is_git(source)
    commands.add(root, argparse.Namespace(source=None, given=None if git else source, git=source if git else None, look=args.look,
                                          json=args.json, workdir=None, folder=None, name=None, title="", purpose=""))


def _add_options(p) -> None:
    p.add_argument("name", help="name of the app in the store, see 'store'")
    p.add_argument("--look", action="store_true", help="add nothing: print as JSON what the app brings and whether it is here already")
    p.add_argument("--json", action="store_true", help="say what was done as JSON, for a page")


GUIDE = {
    "store": ("the apps the Skill Store offers, and which of them are here", "store", listed),
    "store-add": ("take an app of the Skill Store into the workspace", "store-add shop", add),
}
OPTIONS = {"store-add": _add_options}
