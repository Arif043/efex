"""'doctor': looks at everything a workspace needs to work, says what stands in its way and how to put it right.
It changes nothing. Each look is one function that gives a Finding, so a new cause of trouble is one function more."""
from __future__ import annotations

import http.client
import json
import os
import shutil
import sys
from dataclasses import asdict
from datetime import datetime
from pathlib import Path

import backup_commands
import backup_plan
import onboarding
import service
import vault_commands
import version
from apps import contract, spoken
from backups import SAVED
from commands import HOST
from findings import BAD, GOOD, OPEN, Finding, ended, shown
from host import Accounts
from root import Root, RootError
from web import ACCOUNTS

OLDEST = (3, 9)
GIGABYTE = 1_000_000_000
LITTLE, NOTHING = 5 * GIGABYTE, 1 * GIGABYTE  # free space that is said, and with which backups and the database fail soon
OLD_DAYS = 7


def _python(root: Root, port: int) -> Finding:
    running = ".".join(map(str, sys.version_info[:3]))
    if sys.version_info < OLDEST:
        return Finding("Python", BAD, f"{running} is too old", f"efex needs {'.'.join(map(str, OLDEST))} or newer: https://www.python.org/downloads/")
    return Finding("Python", GOOD, running)


def _programs(root: Root, port: int) -> Finding:
    if not shutil.which("uv"):
        return Finding("Programs", BAD, "uv is missing, which starts the dashboard", "Install it: https://docs.astral.sh/uv/")
    if not shutil.which("git"):
        return Finding("Programs", OPEN, "Git is missing, so no skill can be taken from a repository", "Install it: https://git-scm.com/downloads")
    return Finding("Programs", GOOD, "uv and Git are there")


def _workspace(root: Root, port: int) -> Finding:
    if not os.access(root.folder, os.W_OK):
        return Finding("Workspace", BAD, f"{root.folder} cannot be written", "Give your user the right to write there")
    return Finding("Workspace", GOOD, f"{root.title()}, in {root.folder}")


def _space(root: Root, port: int) -> Finding:
    free = shutil.disk_usage(root.folder).free
    said = f"{free / GIGABYTE:.0f} GB free"
    if free < LITTLE:
        return Finding("Disk", BAD if free < NOTHING else OPEN, said, "Make room: backups and the chats need some. Old backups go on the page Backups")
    return Finding("Disk", GOOD, said)


def _agents(root: Root, port: int) -> Finding:
    found = onboarding.assistants()
    ready = [one["label"] for one in found if one["in_turn"] and one["signed_in"] is not False]
    if ready:
        return Finding("Agents", GOOD, f"{' and '.join(ready)} can work here")
    there = next((one for one in found if one["installed"] and one["in_turn"]), None)
    if there:
        return Finding("Agents", BAD, f"Nobody is signed in to {there['label']}", f"Run: {there['sign_in']}")
    return Finding("Agents", BAD, "No agent is installed", "Install one: " + ", or ".join(f"{one['label']}, {one['get']}" for one in found))


def _accounts(root: Root, port: int) -> Finding:
    file = root.folder / ACCOUNTS
    names = Accounts(file).names() if file.is_file() else []
    if not names:
        return Finding("Accounts", BAD, "Nobody can sign in yet", "Run: efex start, and open the link it shows")
    return Finding("Accounts", GOOD, f"{len(names)} can sign in" if len(names) > 1 else f"{names[0]} can sign in")


def _apps(root: Root, port: int) -> Finding:
    names, broken = [], []
    for mount in root.mounts():
        try:
            app = contract(root, mount)
            if not root.workdir_of(mount).is_dir():
                raise RootError(f"its folder {root.workdir_of(mount)} is missing")
            if not app.static.is_dir():
                raise RootError(f"its pages are missing: {app.static}")
            names.append(mount.title or spoken(app.title))
        except RootError as error:
            broken.append(f"{mount.name}: {error}")
    if broken:
        return Finding("Apps", BAD, "; ".join(broken), "Take the skill in again with 'update <source>', or unhook the app with 'remove <name>'; its data stays")
    return Finding("Apps", GOOD if names else OPEN, ", ".join(names) or "none yet", "" if names else "Choose one in the Skill Store, or: efex add <folder, ZIP or repository>")


def _vault(root: Root, port: int) -> Finding:
    missing = vault_commands.missing(root)
    if missing:
        first = missing[0]
        return Finding("Vault", OPEN, "missing: " + ", ".join(f"{entry['name']} ({spoken(entry['app'])})" for entry in missing),
                       f"Put it in on the page Vault, or: efex vault-set {first['name']}")
    return Finding("Vault", GOOD, "holds all the apps ask for")


def _answers(port: int) -> bool | None:
    """Whether efex answers at this port of the computer. None: nobody does."""
    asked = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
    try:
        asked.request("GET", "/health")
        return json.loads(asked.getresponse().read(200)) == {"ok": True}
    except ConnectionRefusedError:
        return None
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        asked.close()


def _own(root: Root, port: int) -> bool:
    """Whether who answers there serves this workspace: its host noted port and process when it began."""
    kept = root.setting(HOST)
    if kept.get("port") != port or not kept.get("process"):
        return False
    try:
        os.kill(kept["process"], 0)  # sends nothing: it only asks whether the process is there
    except PermissionError:  # somebody else's process has the number now, or the host runs as another user
        pass
    except OSError:
        return False
    return True


def _dashboard(root: Root, port: int) -> Finding:
    try:
        kept = service.keeper()
        mine = service.Service(root.folder, (), "")
        installed, runs = kept.file(mine).is_file(), kept.running(mine)
    except RootError:
        installed = runs = False
    answer = _answers(port)
    if answer and not _own(root, port):
        return Finding("Dashboard", OPEN, f"Another workspace answers at port {port}", f"Run: efex start --port {port + 1}")
    if answer:
        return Finding("Dashboard", GOOD, f"http://127.0.0.1:{port} answers{', and starts with this computer' if installed else ''}")
    if answer is False:
        return Finding("Dashboard", BAD, f"Something else answers at port {port}", "Choose another port: efex start --port 8500")
    if runs:
        return Finding("Dashboard", BAD, f"The service runs, but nobody answers at port {port}", f"Name its port with --port, or read {mine.log}")
    if installed:
        return Finding("Dashboard", BAD, "The service is installed and does not run", f"Read {mine.log}, then: efex service install")
    return Finding("Dashboard", OPEN, f"nobody answers at port {port}", "Run: efex start. Always there: efex service install")


def _backups(root: Root, port: int, now=datetime.now) -> Finding:
    made = [one for one in backup_commands.store(root).all() if one["workspace"]["state"] == SAVED]
    plan = backup_plan.plan_of(root)
    fix = "" if plan.cron else "Let them make themselves: efex backup-plan --every day --at 03:00"
    if not made:
        return Finding("Backups", OPEN, "none yet", fix or "Run: efex backup")
    days = (now() - datetime.fromisoformat(made[0]["made"]).replace(tzinfo=None)).days
    said = "the last one is of today" if days < 1 else f"the last one is {days} day{'s' if days > 1 else ''} old"
    if not backup_plan.whole(made[0]):
        return Finding("Backups", BAD, f"{said}, and not everything could be saved", "The page Backups says what, and why")
    if plan.to and not Path(plan.to).is_dir():
        return Finding("Backups", BAD, f"{said}, but the second place is not there: {plan.to}", "Plug the disk in, or name another folder on the page Backups")
    return Finding("Backups", GOOD if days < OLD_DAYS else OPEN, said, "" if days < OLD_DAYS else fix or "Run: efex backup")


LOOKS = {"Python": _python, "Programs": _programs, "Workspace": _workspace, "Disk": _space, "Agents": _agents, "Accounts": _accounts,
         "Apps": _apps, "Vault": _vault, "Dashboard": _dashboard, "Backups": _backups}
WITHOUT = ("Python", "Programs", "Agents")  # what can be said where there is no workspace yet


def looked(root: Root, port: int = 8400, looks=LOOKS) -> list[Finding]:
    """Every look once. One that fails itself is a finding too: the others are still made."""
    found = []
    for what, look in looks.items():
        if root.exists() or what in WITHOUT:
            try:
                found.append(look(root, port))
            except (RootError, OSError, ValueError, KeyError) as error:
                found.append(Finding(what, BAD, str(error) or type(error).__name__))
        elif what == "Workspace":
            found.append(Finding(what, BAD, f"There is none in {root.folder}", "Run: efex start. Or name the one you have: efex --root <folder> doctor"))
    return found


def doctor(root: Root, args) -> None:
    kept = root.setting(HOST) if root.exists() else {}
    found = looked(root, args.port or kept.get("port") or 8400)
    if args.json:
        print(json.dumps({"version": version.named(), "findings": [asdict(one) for one in found]}, ensure_ascii=False, indent=2))
    else:
        print(f"efex {version.named()}\n")
        shown(found)
    ended(found)


def _options(p) -> None:
    p.add_argument("--port", type=int, default=None, help="where the dashboard answers. Without it: where this workspace was served last, else 8400")
    p.add_argument("--json", action="store_true", help="say it as JSON, for a program")


GUIDE = {"doctor": ("say what a workspace needs, what stands in its way and how to put it right; changes nothing. Exit code 1 if something does not work",
                    "doctor", doctor)}
OPTIONS = {"doctor": _options}
