"""The commands that compose a root: create it, add and remove apps, link them to the context, show
what is there, check it."""
from __future__ import annotations

import contextlib
import json
import os
import shlex
import shutil
import sys
import tempfile
from dataclasses import replace
from pathlib import Path

import agents_file
import backup_commands
import backup_plan
import backups
import file_commands
import helpers
import inbox_commands
import note_commands
import onboarding
import record_commands
import releases
import renamed
import shared
import skills
import store
import usage
import vault_commands
import voice_commands
from apps import described, open_points
from host import load
from host.widgets import listed
from host.instructions import placed
from root import Mount, Root, RootError

HOME = Path(__file__).resolve().parent.parent  # the folder of efex itself
SCRIPT = HOME / "scripts" / "efex.py"


HOST = "host"  # the setting in efex.json the running host keeps its Python in


def hosted(root: Root, port: int = 0) -> None:
    """The host keeps the Python it runs with in the root before it writes the text for agents: its agents may
    run only that command line without a question (host/cli.py, host/agents). With a port also where it serves and
    as which process, so that a look at the workspace knows its own dashboard from that of another."""
    held = root.setting(HOST)
    now = {**held, **({"python": sys.executable} if sys.executable else {}), **({"port": port, "process": os.getpid()} if port else {})}
    if now != held:
        root.keep(HOST, now)


def python(root: Root) -> str:
    """The Python an agent of this root is told to run efex with: the host's, as it kept it, so that a command
    run by hand with another Python (python3 of Homebrew, say) does not write a line the host refuses.
    Without a host, or when its Python is gone, the one that runs this very command."""
    kept = root.setting(HOST).get("python") if root.exists() else None
    return kept if kept and Path(kept).is_file() else sys.executable or "python3"


def call(root: Root) -> str:
    """This command line as an agent has to type it for this root."""
    return " ".join(shlex.quote(part) for part in (python(root), str(SCRIPT), "--root", str(root.folder)))


def written(root: Root, title: str, mounts: list[Mount]) -> None:
    """Keeps the apps, and brings what follows from them up to it: the text for agents, their subagents, the
    context and the link to it in every app's folder."""
    root.save(title, mounts)
    agents_file.write(root.folder, title, described(root), {"call": call(root), "home": str(HOME), "folder": shared.FOLDER, "notes": shared.NOTES, "files": shared.FILES})
    placed(root.folder / agents_file.OWN, load(HOME).instructions.format(skill=HOME, workdir=root.folder, call=call(root)))  # there before any host started
    for folder in (root.folder, root.folder / agents_file.OWN):  # where older versions of efex put the subagents
        helpers.cleared(HOME / "agents", folder)
    for problem in shared.linked(root):
        print(f"Not linked to the context: {problem}")


def init(root: Root, args) -> None:
    if root.exists():
        raise RootError(f"{root.folder} is a root already")
    written(root, args.title or root.folder.name, [])
    onboarding.begun(root)
    print(f"Root ready: {root.folder}")


def _stored(root: Root, folder: Path) -> str:
    """A folder inside the root is kept relative, so the root can be moved."""
    base = root.folder.resolve()
    return str(folder.relative_to(base)) if folder.is_relative_to(base) else str(folder)


def _workdir(root: Root, given: str, mounts: list[Mount]) -> Path:
    """The folder a new app works in, checked before anything is written."""
    workdir = (root.folder / Path(given).expanduser()).resolve()
    if not workdir.is_relative_to(root.folder.resolve()) or workdir == root.folder.resolve():
        raise RootError(f"An app works in a folder of its own inside the workspace, not in {workdir}: "
                        "its agent reads what the workspace tells every agent only there.")
    taken = next((other for other in mounts if root.workdir_of(other) == workdir), None)
    if taken:
        raise RootError(f"The app '{taken.name}' works in {workdir} already. Two apps never share a folder.")
    if workdir == shared.folder(root) or shared.folder(root) in workdir.parents:
        raise RootError(f"{shared.folder(root)} is the context of the workspace. Give the app a folder of its own.")
    if workdir == skills.folder(root).resolve() or skills.folder(root).resolve() in workdir.parents:
        raise RootError(f"{skills.folder(root)} holds the skills of the workspace. Give the app a folder of its own.")
    if workdir == backups.folder(root).resolve() or backups.folder(root).resolve() in workdir.parents:
        raise RootError(f"{backups.folder(root)} holds the backups of the workspace. Give the app a folder of its own.")
    return workdir


def _users(root: Root, name: str) -> list[str]:
    """The apps that use the skill <root>/_skills/<name>."""
    return [mount.name for mount in root.mounts() if mount.skill == f"{skills.FOLDER}/{name}"]


def add(root: Root, args) -> None:
    """A skill comes in as a copy in <root>/_skills/<name> and becomes an app with a folder of its own."""
    with skills.locked(root), tempfile.TemporaryDirectory(prefix="efex-skill-") as at:
        taken = skills.staged(root, skills.source_of(args), Path(at))
        app, mounts = load(taken), root.mounts()
        here = (skills.folder(root) / app.name).exists()
        if args.look:
            return print(json.dumps({**skills.brings(taken), "here": here, "apps": _users(root, app.name)}, ensure_ascii=False))
        if here:
            raise RootError(f"The skill '{app.name}' is in this workspace already (apps: {', '.join(_users(root, app.name)) or 'none'}). "
                            f"A new version comes in with 'update', a second app of it with 'clone'.")
        name = args.name or app.name
        if any(other.name == name for other in mounts):
            raise RootError(f"An app '{name}' is there already. Give this one another --name, and say with --title and "
                            "--purpose what it is called and what it is for beside the other.")
        workdir = _workdir(root, args.workdir or args.folder or name, mounts)
        mount = Mount(name, f"{skills.FOLDER}/{app.name}", _stored(root, workdir), args.title.strip(), args.purpose.strip())
        skills.placed(root, taken, app.name)
        workdir.mkdir(parents=True, exist_ok=True)
        written(root, root.title(), [*mounts, mount])
    if args.json:
        return print(json.dumps({"app": mount.name, "title": mount.title or app.title, "skill": mount.skill}, ensure_ascii=False))
    print(f"App '{mount.name}' added: {app.title} works in {workdir}, its skill lies in {root.folder / mount.skill}")


def update(root: Root, args) -> None:
    """A new version of a skill that is here: its folder in _skills is replaced, the folders of its apps stay."""
    with skills.locked(root), tempfile.TemporaryDirectory(prefix="efex-skill-") as at:
        taken = skills.staged(root, skills.source_of(args), Path(at))
        app = load(taken)
        if not (skills.folder(root) / app.name).exists():
            raise RootError(f"No skill '{app.name}' in this workspace yet. Take it in with 'add'.")
        skills.placed(root, taken, app.name)
        refresh(root)
    users = _users(root, app.name)
    if args.json:
        return print(json.dumps({"skill": app.name, "title": app.title, "apps": users}, ensure_ascii=False))
    print(f"Skill '{app.name}' updated" + (f"; its apps {', '.join(users)} keep their folders and data" if users else ""))


def taken_in(root: Root) -> None:
    """The skills of an older root lay anywhere on the computer: each is copied into <root>/_skills once. Apps of
    one skill share one copy. A skill whose folder is gone stays as it was and is not served."""
    mounts, copies, moved = root.mounts(), {}, []
    for mount in [mount for mount in mounts if skills.outside(root, mount.skill)]:
        source = Path(mount.skill).expanduser().resolve()
        if source not in copies and source.is_dir():
            try:
                with tempfile.TemporaryDirectory(prefix="efex-skill-") as at:
                    taken = skills.staged(root, str(source), Path(at))
                    name = load(taken).name
                    name = next(name for name in (name, *(f"{name}-{count}" for count in range(2, 99)))
                                if not (skills.folder(root) / name).exists())
                    copies[source] = skills.placed(root, taken, name)
            except RootError as error:
                print(f"The skill of '{mount.name}' could not be taken into the workspace: {error}", file=sys.stderr)
        if source in copies:
            moved.append(mount.name)
    if moved:
        root.save(root.title(), [replace(mount, skill=copies[Path(mount.skill).expanduser().resolve()])
                                 if mount.name in moved else mount for mount in mounts])
        print(f"Skills copied into {skills.folder(root)} for the apps {', '.join(moved)}. Changes to the folders they came from "
              "reach the workspace only with 'update'.", file=sys.stderr)


def refresh(root: Root) -> None:
    """Writes again what efex keeps in the root. After a new version of efex, or after efex itself was moved."""
    written(root, root.title(), root.mounts())


def upgraded(root: Root) -> None:
    """A root of an older efex is brought up to this one before any command uses it: its notes move into the
    context, and what efex keeps in the root is written again. What that says goes to the error output, so a
    command that prints JSON still prints only JSON. A workspace of the time efex was called aios takes the
    new name first (renamed.py)."""
    if renamed.taken_over(root.folder):
        print(f"The workspace {root.folder} was made by aios: its files are called efex now.", file=sys.stderr)
        with contextlib.redirect_stdout(sys.stderr):
            refresh(root)
    if not root.exists():
        return
    outside = any(skills.outside(root, mount.skill) for mount in root.mounts())
    if outside:
        with skills.locked(root):
            if any(skills.outside(root, mount.skill) for mount in root.mounts()):  # not done meanwhile by another command
                taken_in(root)
    if shared.moved(root) or outside:
        with contextlib.redirect_stdout(sys.stderr):
            refresh(root)


def link(root: Root, args) -> None:
    """For a root made before it had a context, or after a folder was moved by hand."""
    refresh(root)
    print(f"Context: {shared.folder(root)} (notes in '{shared.NOTES}/', files in '{shared.FILES}/'), linked as '{shared.FOLDER}' in the folder of every app")


def rename(root: Root, args) -> None:
    if not args.title.strip():
        raise RootError("A workspace needs a name")
    agents_file.renamed(root.folder, root.title(), args.title.strip())
    root.save(args.title.strip(), root.mounts())
    print(f"The workspace is now called '{args.title.strip()}'")


def remove(root: Root, args) -> None:
    """The copy of the skill goes with its last app; it can be taken in again. The folder and data of the app stay."""
    gone = root.mount(args.name)
    shared.unlinked(root, gone)
    left = [mount for mount in root.mounts() if mount.name != args.name]
    written(root, root.title(), left)
    alone = not skills.outside(root, gone.skill) and all(mount.skill != gone.skill for mount in left)
    if alone:
        shutil.rmtree(root.folder / gone.skill, ignore_errors=True)
    print(f"App '{args.name}' removed. Its folder and its data stay where they are" + (f"; its skill {gone.skill} is gone with it." if alone else "."))


def context(root: Root, args) -> None:
    """What the agent of the root needs before it does anything."""
    print(f"Root: {root.folder}\nTitle: {root.title()}\n\nApps:")
    for app in described(root):
        print(f"- {app['name']}: {app['title']}. {agents_file.said(app)} (works in {app['workdir']})")
    held, kept = len(note_commands.files_of(root).paths()), len(file_commands.shelf_of(root).all())
    print(f"\nContext: {shared.folder(root)}, linked as '{shared.FOLDER}' in the folder of every app: {held} notes in '{shared.NOTES}/', {kept} files in '{shared.FILES}/'."
          f"\nIt is yours to keep: {call(root)} note-search --text \"<words>\", note-show, note-add, note-write (guide: {HOME / 'references' / 'context.md'}),"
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


def inbox_widget(root: Root) -> dict:
    """The widget "Inbox" of the workspace (template list, host/widgets.py): what waits for the user, newest first."""
    waiting = inbox_commands.Inbox(inbox_commands.Desk(root.folder)).open()
    titles = {app["name"]: app["title"] for app in described(root)}
    return {"items": [{"title": item["title"], "detail": titles.get(item["source"], item["source"]), "open": "_inbox"} for item in waiting[:SHOWN]],
            "more": max(0, len(waiting) - SHOWN), "empty": "Nothing waits.", "open": "_inbox"}


SHOWN = 5  # lines of a list widget of the workspace
VIEWS = {"apps": lambda root, args: {"initialized": True, "root": str(root.folder), "title": root.title(), "apps": described(root),
                                     "setup": onboarding.is_open(root), "widgets": listed(load(HOME))},
         "setup": lambda root, args: onboarding.view(root),
         "widget-inbox": lambda root, args: inbox_widget(root),
         "check": lambda root, args: {"apps": open_points(root), "knowledge": note_commands.open_point(root)["open"].splitlines()},
         "inbox": lambda root, args: inbox_commands.view_inbox(root),
         "log": lambda root, args: record_commands.view(root),
         "usage": lambda root, args: usage.view(root),
         "vault": lambda root, args: vault_commands.view(root),
         "store": lambda root, args: store.view(root),
         "backups": lambda root, args: {**backup_commands.view(root), "plan": backup_plan.view(root)},
         "about": lambda root, args: releases.about(),
         "updates": lambda root, args: releases.found(),
         "voice": lambda root, args: voice_commands.session(root, int(args.id or 0)), **note_commands.VIEWS, **file_commands.VIEWS, **note_commands.past_views()}
