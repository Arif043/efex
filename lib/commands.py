"""The commands that compose a root: create it, add and remove apps, show what is there, check it."""
from __future__ import annotations

import json
import shlex
import sys
from pathlib import Path

import agents_file
import inbox_commands
from apps import contract, described, open_points
from root import Mount, Root, RootError

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "aios.py"


def call(root: Root) -> str:
    """This command line as an agent has to type it for this root."""
    return " ".join(shlex.quote(part) for part in ("python3", str(SCRIPT), "--root", str(root.folder)))


def _written(root: Root, title: str, mounts: list[Mount]) -> None:
    root.save(title, mounts)
    agents_file.write(root.folder, title, call(root), described(root))


def init(root: Root, args) -> None:
    if root.exists():
        raise RootError(f"{root.folder} is a root already")
    _written(root, args.title or root.folder.name, [])
    print(f"Root ready: {root.folder}")


def _stored(root: Root, folder: Path) -> str:
    """A folder inside the root is kept relative, so the root can be moved."""
    base = root.folder.resolve()
    return str(folder.relative_to(base)) if folder.is_relative_to(base) else str(folder)


def add(root: Root, args) -> None:
    skill = Path(args.skill).expanduser().resolve()
    workdir = (root.folder / Path(args.workdir).expanduser()).resolve()
    # a skill without a readable contract is refused here, before anything is written
    name = args.name or contract(root, Mount("skill", str(skill), ".")).name
    mount, mounts = Mount(name, str(skill), _stored(root, workdir)), root.mounts()
    contract(root, mount)
    if any(other.name == mount.name for other in mounts):
        raise RootError(f"An app '{mount.name}' is there already. Give another one with --name.")
    workdir.mkdir(parents=True, exist_ok=True)
    _written(root, root.title(), [*mounts, mount])
    print(f"App '{mount.name}' added: {skill} works in {workdir}")


def rename(root: Root, args) -> None:
    if not args.title.strip():
        raise RootError("A workspace needs a name")
    root.save(args.title.strip(), root.mounts())
    print(f"The workspace is now called '{args.title.strip()}'")


def remove(root: Root, args) -> None:
    root.mount(args.name)
    _written(root, root.title(), [mount for mount in root.mounts() if mount.name != args.name])
    print(f"App '{args.name}' removed. Its folder and its data stay where they are.")


def context(root: Root, args) -> None:
    """What the agent of the root needs before it does anything."""
    print(f"Root: {root.folder}\nTitle: {root.title()}\n\nApps:")
    for app in described(root):
        print(f"- {app['name']}: {app['title']}. {app['description']} (works in {app['workdir']})")
    print(f"\nHand a task to an app: {call(root)} ask <app> \"<task>\"\nRules and flows: {root.folder / 'AGENTS.md'}")


def check(root: Root, args) -> None:
    points = open_points(root)
    for point in points:
        print(f"{point['name']}: {'ok' if not point['open'] else 'open'}")
        if point["open"]:
            print("\n".join(f"  {line}" for line in point["open"].splitlines()))
    if any(point["open"] for point in points):
        sys.exit(1)


def view(root: Root, args) -> None:
    """What a frontend shows, as JSON. A folder that is no root yet answers too, so the page can say so."""
    if not root.exists():
        return print(json.dumps({"initialized": False, "root": str(root.folder), "title": "", "apps": []}))
    data = {"initialized": True, "root": str(root.folder), "title": root.title(), "apps": described(root)}
    if args.what == "check":
        data = {"apps": open_points(root)}
    if args.what == "inbox":
        data = inbox_commands.view_inbox(root)
    print(json.dumps(data, ensure_ascii=False))
