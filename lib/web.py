"""'web': one host for the root and every app in it. The root's own pages lie at /, each app below /apps/<name>/."""
from __future__ import annotations

from pathlib import Path

from hostkit import serve

from desk import Desk, StoredCursors
from receiver import Receiver

from root import Root

SKILL = Path(__file__).resolve().parent.parent


def serve_root(root: Root, args) -> None:
    apps = {"": (SKILL, root.folder)}
    if root.exists():
        apps.update({f"apps/{mount.name}": (root.skill_of(mount), root.workdir_of(mount)) for mount in root.mounts()})
    if not root.exists():  # nothing to receive yet: the page only offers to create the root
        return serve(apps, args.port, f"aios for {root.folder}", open_browser=args.open)
    desk = Desk(root.folder)
    serve(apps, args.port, f"aios for {root.folder}", open_browser=args.open,
          subscriber=lambda host: Receiver(root, desk, host), cursors=StoredCursors(desk))
