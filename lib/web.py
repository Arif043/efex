"""'web': one host for the root and every app in it. The root's own pages lie at /, each app below /apps/<name>/.
'users': who may sign in when that host serves a team."""
from __future__ import annotations

from pathlib import Path

from hostkit import serve
from hostkit import team

from desk import Desk, StoredCursors
from receiver import Receiver

from root import Root

SKILL = Path(__file__).resolve().parent.parent
ACCOUNTS = "accounts.sqlite"  # in the root's folder: hashes of passwords and of session keys, nothing readable


def serve_root(root: Root, args) -> None:
    apps = {"": (SKILL, root.folder)}
    listen = team.listen_of(args, root.folder / ACCOUNTS)
    title = f"aios for {root.folder}"
    if not root.exists():  # nothing to receive yet: the page only offers to create the root
        return serve(apps, args.port, title, open_browser=args.open, listen=listen)
    apps.update({f"apps/{mount.name}": (root.skill_of(mount), root.workdir_of(mount)) for mount in root.mounts()})
    desk = Desk(root.folder)
    serve(apps, args.port, title, open_browser=args.open, listen=listen,
          subscriber=lambda host: Receiver(root, desk, host), cursors=StoredCursors(desk))


def users(root: Root, args) -> None:
    team.users(root.folder / ACCOUNTS, args.action, args.name)
