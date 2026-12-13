"""The commands that compose a root: create it, add and remove apps, link them to the context, show
what is there, check it."""
from __future__ import annotations

import contextlib
import json
import shlex
import sys
from pathlib import Path

import agents_file
import file_commands
import helpers
import inbox_commands
import note_commands
import record_commands
import shared
import vault_commands
import voice_commands
from apps import contract, described, open_points
from host import load
from host.instructions import placed
from root import Mount, Root, RootError

HOME = Path(__file__).resolve().parent.parent  # the folder of aios itself
SCRIPT = HOME / "scripts" / "aios.py"


def call(root: Root) -> str:
    """This command line as an agent has to type it for this root, with the Python that runs this very command:
    inside a host that is the host's own, the one its agent may run without a question (host/cli.py)."""
    return " ".join(shlex.quote(part) for part in (sys.executable or "python3", str(SCRIPT), "--root", str(root.folder)))


def written(root: Root, title: str, mounts: list[Mount]) -> None:
    """Keeps the apps, and brings what follows from them up to it: the text for agents, their subagents, the
    context and the link to it in every app's folder."""
    root.save(title, mounts)
    agents_file.write(root.folder, title, described(root), {"call": call(root), "home": str(HOME), "folder": shared.FOLDER, "notes": shared.NOTES, "files": shared.FILES})
    placed(root.folder / agents_file.OWN, load(HOME).instructions.format(skill=HOME, workdir=root.folder, call=call(root)))  # there before any host started
    for folder in (root.folder, root.folder / agents_file.OWN):  # where older versions of aios put the subagents
        helpers.cleared(HOME / "agents", folder)
    for problem in shared.linked(root):
        print(f"Not linked to the context: {problem}")


def init(root: Root, args) -> None:
    if root.exists():
        raise RootError(f"{root.folder} is a root already")
    written(root, args.title or root.folder.name, [])
    print(f"Root ready: {root.folder}")


def _stored(root: Root, folder: Path) -> str:
    """A folder inside the root is kept relative, so the root can be moved."""
    base = root.folder.resolve()
    return str(folder.relative_to(base)) if folder.is_relative_to(base) else str(folder)


def add(root: Root, args) -> None:
    skill = Path(args.skill).expanduser().resolve()
    workdir = (root.folder / Path(args.workdir).expanduser()).resolve()
    if not workdir.is_relative_to(root.folder.resolve()) or workdir == root.folder.resolve():
        raise RootError(f"An app works in a folder of its own inside the workspace, not in {workdir}: "
                        "its agent reads what the workspace tells every agent only there.")
    # a skill without a readable contract is refused here, before anything is written
    name = args.name or contract(root, Mount("skill", str(skill), ".")).name
    mount, mounts = Mount(name, str(skill), _stored(root, workdir), args.title.strip(), args.purpose.strip()), root.mounts()
    contract(root, mount)
    if any(other.name == mount.name for other in mounts):
        raise RootError(f"An app '{mount.name}' is there already. Give this one another --name, and say with --title and "
                        "--purpose what it is called and what it is for beside the other.")
    taken = next((other for other in mounts if root.workdir_of(other) == workdir), None)
    if taken:
        raise RootError(f"The app '{taken.name}' works in {workdir} already. Two apps never share a folder.")
    if workdir == shared.folder(root) or shared.folder(root) in workdir.parents:
        raise RootError(f"{shared.folder(root)} is the context of the workspace. Give the app a folder of its own.")
    workdir.mkdir(parents=True, exist_ok=True)
    written(root, root.title(), [*mounts, mount])
    print(f"App '{mount.name}' added: {skill} works in {workdir}")


def refresh(root: Root) -> None:
    """Writes again what aios keeps in the root. After a new version of aios, or after aios itself was moved."""
    written(root, root.title(), root.mounts())


def upgraded(root: Root) -> None:
    """A root of an older aios is brought up to this one before any command uses it: its notes move into the
    context, and what aios keeps in the root is written again. What that says goes to the error output, so a
    command that prints JSON still prints only JSON."""
    if root.exists() and shared.moved(root):
        with contextlib.redirect_stdout(sys.stderr):
            refresh(root)


def link(root: Root, args) -> None:
    """For a root made before it had a context, or after a folder was moved by hand."""
    refresh(root)
    print(f"Context: {shared.folder(root)} (notes in '{shared.NOTES}/', files in '{shared.FILES}/'), linked as '{shared.FOLDER}' in the folder of every app")


def rename(root: Root, args) -> None:
    if not args.title.strip():
        raise RootError("A workspace needs a name")
    root.save(args.title.strip(), root.mounts())
    print(f"The workspace is now called '{args.title.strip()}'")


def remove(root: Root, args) -> None:
    shared.unlinked(root, root.mount(args.name))
    written(root, root.title(), [mount for mount in root.mounts() if mount.name != args.name])
    print(f"App '{args.name}' removed. Its folder and its data stay where they are.")


def context(root: Root, args) -> None:
    """What the agent of the root needs before it does anything."""
    print(f"Root: {root.folder}\nTitle: {root.title()}\n\nApps:")
    for app in described(root):
        print(f"- {app['name']}: {app['title']}. {agents_file.said(app)} (works in {app['workdir']})")
    held, kept = len(note_commands.files_of(root).paths()), len(file_commands.shelf_of(root).all())
    print(f"\nContext: {shared.folder(root)}, linked as '{shared.FOLDER}' in the folder of every app: {held} notes in '{shared.NOTES}/', {kept} files in '{shared.FILES}/'."
          f"\nIt is yours to keep: {call(root)} note-search --text \"<words>\", note-show, note-add, note-write (rules: {HOME / 'references' / 'zettelkasten.md'}),"
          f" file-list, file-add, file-move, file-remove")
    print(f"\nHand a task to an app: {call(root)} ask <app> \"<task>\"\nThe agent's own file: {root.folder / agents_file.OWN / 'AGENTS.md'}")


def check(root: Root, args) -> None:
    """Every app and the context, or the one that is named: who used one app looks at that one."""
    if args.app and args.app != shared.FOLDER and args.app not in {mount.name for mount in root.mounts()}:
        raise RootError(f"No app '{args.app}'. Known: {', '.join([shared.FOLDER, *(mount.name for mount in root.mounts())])}")
    knowledge = [note_commands.open_point(root)] if args.app in (None, shared.FOLDER) else []
    apps = open_points(root, args.app or "") if args.app != shared.FOLDER else []
    note_commands.report([*knowledge, *apps])


def view(root: Root, args) -> None:
    """What a frontend shows, as JSON. A folder that is no root yet answers too, so the page can say so."""
    if not root.exists():
        return print(json.dumps({"initialized": False, "root": str(root.folder), "title": "", "apps": []}))
    print(json.dumps(VIEWS[args.what](root, args), ensure_ascii=False))


VIEWS = {"apps": lambda root, args: {"initialized": True, "root": str(root.folder), "title": root.title(), "apps": described(root)},
         "check": lambda root, args: {"apps": open_points(root), "knowledge": note_commands.open_point(root)["open"].splitlines()},
         "inbox": lambda root, args: inbox_commands.view_inbox(root),
         "log": lambda root, args: record_commands.view(root),
         "vault": lambda root, args: vault_commands.view(root),
         "voice": lambda root, args: voice_commands.session(root, int(args.id or 0)), **note_commands.VIEWS, **file_commands.VIEWS, **note_commands.past_views()}
