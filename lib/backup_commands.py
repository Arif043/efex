"""Commands for the backups of a workspace: make one of every app, list them, bring an app back to one, remove one.

An app takes part by naming two commands in its contract (app.json, "backup"): `save` writes a copy of everything
it keeps into the folder it is given, `restore` brings it back to the copy in that folder. efex only names the
folder and keeps the copies in one place, <root>/_backups (backups.py); it never reads or writes an app's own
folder. An app that names no backup is listed as such, so nobody takes it for saved. What efex itself keeps in
the root goes into every backup of the whole workspace as a part of its own (backup_workspace.py)."""
from __future__ import annotations

import json
import shutil
import subprocess
from datetime import datetime

import backup_workspace
import backups
import shared
from apps import contract
from backups import EMPTY, FAILED, NONE, SAVED, Backups
from host import Cli
from host.instructions import FILES
from host.routes import fill
from root import Mount, Root, RootError
from vault_commands import kept

GIVEN = (*FILES, shared.FOLDER, ".DS_Store", ".claude", ".codex", ".agents")  # what the system, efex and the host put into the folder of every app
NOTE = "NOTE: "  # what a line an app prints starts with, when the user has to know it
MAX_ERROR = 400  # of what a command said when it failed, as much as a list shows


def store(root: Root) -> Backups:
    return Backups(backups.folder(root))


def _cli(root: Root, mount: Mount, app) -> Cli:
    found = kept(root)
    return Cli(app, root.workdir_of(mount), secrets=lambda secret: found(mount.name, secret))


def _ran(cli: Cli, command: tuple, folder) -> tuple[str, list[str]]:
    """Runs a command of an app's backup with its folder: (what went wrong, empty if it ran; what the user has to know)."""
    try:
        done = cli.call(fill(command, {"folder": str(folder)}))
    except (OSError, subprocess.TimeoutExpired) as error:
        return str(error)[:MAX_ERROR], []
    if done.returncode != 0:
        return (done.stderr.strip().removeprefix("Error: ") or "The command failed")[:MAX_ERROR], []
    return "", [line.removeprefix(NOTE)[:MAX_ERROR] for line in done.stdout.splitlines() if line.startswith(NOTE)]


def _unused(folder) -> bool:
    """Whether an app has kept nothing yet: its folder holds only what efex and the host write into every one."""
    return folder.is_dir() and not any(entry.name not in GIVEN for entry in folder.iterdir())


def _once_saved(root: Root, name: str) -> bool:
    """Whether a backup holds the app: then an empty folder now means that its data is gone, not that it has none yet."""
    return any(app["name"] == name and app["state"] == SAVED for made in store(root).all() for app in made["apps"])


def _saved(root: Root, mount: Mount, held) -> dict:
    """One app's part of a backup: what it is, whether its copy is there, and what went wrong if not."""
    entry = {"name": mount.name, "skill": mount.skill, "title": mount.title, "state": NONE, "error": "", "bytes": 0, "notes": []}
    try:
        app = contract(root, mount)
    except RootError as error:
        return {**entry, "state": FAILED, "error": str(error)[:MAX_ERROR]}
    entry["title"] = mount.title or app.title
    if not app.backup_save:
        return entry
    target = held / mount.name
    target.mkdir()
    error, notes = _ran(_cli(root, mount, app), app.backup_save, target) if root.workdir_of(mount).is_dir() else (f"Working directory {root.workdir_of(mount)} is missing", [])
    if not error and not any(target.iterdir()):
        error = "Its backup command wrote nothing into the folder"
    if error and _unused(root.workdir_of(mount)) and not _once_saved(root, mount.name):
        shutil.rmtree(target)
        return {**entry, "state": EMPTY}
    return {**entry, "state": FAILED if error else SAVED, "error": error, "bytes": 0 if error else backups.size(target), "notes": notes}


def _workspace(root: Root, held) -> dict:
    """The workspace's own part of a backup, told like an app's."""
    try:
        backup_workspace.save(root, held / backup_workspace.FOLDER)
    except backup_workspace.BROKEN as error:
        return {"state": FAILED, "error": str(error)[:MAX_ERROR], "bytes": 0}
    return {"state": SAVED, "error": "", "bytes": backups.size(held / backup_workspace.FOLDER)}


def make(root: Root, only: str = "", now: datetime | None = None, auto: bool = False) -> dict:
    """A backup of every app and of what efex itself keeps, or of the one app named. One in which nothing was
    saved is not kept."""
    mounts = [root.mount(only)] if only else root.mounts()
    now = now or datetime.now()
    name, held = store(root).begun(now)
    try:
        apps = [_saved(root, mount, held) for mount in mounts]
        workspace = {"state": NONE, "error": "", "bytes": 0} if only else _workspace(root, held)
    except BaseException:
        store(root).dropped(held)
        raise
    if not any(part["state"] == SAVED for part in (*apps, workspace)):
        store(root).dropped(held)
        failed = [f"{app['name']}: {app['error']}" for app in apps if app["state"] == FAILED]
        raise RootError("Nothing was saved. " + ("; ".join(failed) if failed else
                        "No app here names a backup in its app.json (\"backup\": {\"save\": …, \"restore\": …})."))
    return store(root).kept(name, held, now.isoformat(timespec="seconds"), apps, workspace, auto)


def restore_workspace(root: Root, name: str) -> list[str]:
    """Brings back what efex itself keeps, and writes again what follows from it (the text for agents)."""
    import commands  # it lists this module's commands
    done = backup_workspace.restore(root, store(root).path(name) / backup_workspace.FOLDER)
    commands.refresh(root)
    return done


def _restored(root: Root, mount: Mount | None, saved: dict, at) -> list[str]:
    """Brings one app back to its copy. What the user has to know about it."""
    name = saved["name"]
    if mount is None:
        raise RootError(f"No app '{name}' in this workspace any more. Add its skill again first.")
    if mount.skill != saved["skill"]:
        raise RootError(f"The app '{name}' is of another skill now ({mount.skill}) than when it was saved ({saved['skill']})")
    app = contract(root, mount)
    if not app.backup_restore:
        raise RootError(f"The app '{name}' names no backup in its app.json any more")
    error, notes = _ran(_cli(root, mount, app), app.backup_restore, at / name)
    if error:
        raise RootError(f"'{name}' was not restored: {error}")
    return notes


def restore(root: Root, name: str, only: str = "") -> dict:
    """Brings the apps back to the copies of this backup: the one named, or every one saved in it that is still
    here. An app of another skill under the same name is refused, so no copy reaches a stranger. One that refuses
    does not keep the others from being brought back: {"restored": [name], "notes": {name: [line]}, "failed": {name: why}}."""
    backup, at = store(root).one(name), store(root).path(name)
    saved = {app["name"]: app for app in backup["apps"] if app["state"] == SAVED}
    if only and only not in saved:
        raise RootError(f"The backup {name} holds no copy of '{only}' (saved in it: {', '.join(saved) or 'nothing'})")
    here = {mount.name: mount for mount in root.mounts()}
    done = {"restored": [], "notes": {}, "failed": {}}
    for app_name in [only] if only else [app_name for app_name in saved if app_name in here]:
        try:
            notes = _restored(root, here.get(app_name), saved[app_name], at)
        except RootError as error:
            done["failed"][app_name] = str(error)
            continue
        done["restored"].append(app_name)
        if notes:
            done["notes"][app_name] = notes
    if not done["restored"]:
        raise RootError("; ".join(done["failed"].values()) or f"None of the apps saved in {name} is in this workspace any more")
    return done


def _line(app: dict) -> str:
    return {SAVED: "\n          ".join([f"  saved   {app['name']}  ({_amount(app['bytes'])})", *app.get("notes", [])]), FAILED: f"  FAILED  {app['name']}: {app['error']}",
            NONE: f"  -       {app['name']}  (names no backup)", EMPTY: f"  -       {app['name']}  (holds nothing yet)"}[app["state"]]


def _lines(made: dict) -> list[str]:
    """What a backup holds: the workspace itself first, where it was asked for, then every app."""
    own = [] if made["workspace"]["state"] == NONE else [_line({**made["workspace"], "name": "(the workspace: context, inbox, vault, accounts, settings)"})]
    return [*own, *(_line(app) for app in made["apps"])]


def _amount(count: int) -> str:
    for unit in ("B", "kB", "MB"):
        if count < 1000:
            return f"{count:.0f} {unit}" if unit == "B" else f"{count:.1f} {unit}"
        count /= 1000
    return f"{count:.1f} GB"


def backup(root: Root, args) -> None:
    made = make(root, args.app or "")
    if args.json:
        return print(json.dumps(made, ensure_ascii=False))
    print(f"Backup {made['id']} is in {store(root).path(made['id'])}:")
    print("\n".join(_lines(made)))


def listed(root: Root, args) -> None:
    found = store(root).all()
    for made in found:
        print(f"{made['id']}  made {made['made'].replace('T', ' ')}, {_amount(made['bytes'])}")
        print("\n".join(_lines(made)))
    if not found:
        print("No backup yet. Make one: backup")


def backup_restore(root: Root, args) -> None:
    if args.workspace and (args.app or args.named):
        raise RootError("Either --workspace or an app: bring them back one after the other")
    done = {"restored": restore_workspace(root, args.id), "notes": {}, "failed": {}} if args.workspace else restore(root, args.id, args.app or args.named or "")
    if args.json:
        return print(json.dumps({"id": args.id, **done}, ensure_ascii=False))
    print(f"Restored from backup {args.id}: {', '.join(done['restored'])}")
    for app_name, notes in done["notes"].items():
        print("\n".join(f"  {app_name}: {note}" for note in notes))
    if done["failed"]:
        raise RootError("; ".join(done["failed"].values()))


def backup_remove(root: Root, args) -> None:
    store(root).remove(args.id)
    if args.json:
        return print(json.dumps({"id": args.id, "removed": True}))
    print(f"Backup {args.id} removed.")


def view(root: Root) -> dict:
    """What the page of the backups shows: every backup, and which apps take part."""
    apps = []
    for mount in root.mounts():
        try:
            app = contract(root, mount)
        except RootError:  # an app that cannot be read saves nothing; the dashboard says what is wrong with it
            continue
        apps.append({"name": mount.name, "title": mount.title or app.title, "backs": bool(app.backup_save)})
    return {"backups": store(root).all(), "apps": apps, "folder": str(backups.folder(root))}


def _make_options(p) -> None:
    p.add_argument("app", nargs="?", help="only this app, by its name; left out: every app")
    p.add_argument("--json", action="store_true", help="say what was saved as JSON, for a page")


def _restore_options(p) -> None:
    p.add_argument("id", help="the backup, see 'backups'")
    p.add_argument("app", nargs="?", help="only this app; left out: every app saved in it that is still here")
    p.add_argument("--app", dest="named", help="the same, as an option")
    p.add_argument("--workspace", action="store_true", help="not an app: what efex itself keeps: the context, inbox, runs, chats, "
                                                            "vault, the business, automations and settings. The apps and the accounts stay")
    p.add_argument("--json", action="store_true", help="say what was restored as JSON, for a page")


def _id_options(p) -> None:
    p.add_argument("id", help="the backup, see 'backups'")
    p.add_argument("--json", action="store_true", help="say what was done as JSON, for a page")


GUIDE = {
    "backup": ("make a backup in _backups/: every app that names one in its contract writes a copy of its data, and efex adds what it keeps itself", "backup", backup),
    "backups": ("the backups of this workspace and what each holds", "backups", listed),
    "backup-restore": ("bring apps, or with --workspace what efex itself keeps, back to a backup; what is there now is replaced", "backup-restore 20261222-101500 shop", backup_restore),
    "backup-remove": ("remove a backup", "backup-remove 20261222-101500", backup_remove),
}
OPTIONS = {"backup": _make_options, "backup-restore": _restore_options, "backup-remove": _id_options}
