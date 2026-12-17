"""The apps of a root as their contracts describe them. A contract is read as data; no skill is imported."""
from __future__ import annotations

from host import App, Cli, HostError, load
from host.chat import open_lines, worded
from host.widgets import listed

from root import Mount, Root, RootError


def contract(root: Root, mount: Mount) -> App:
    try:
        return load(root.skill_of(mount))
    except HostError as error:
        raise RootError(f"{root.skill_of(mount)} cannot be an app: {error}") from None


def described(root: Root) -> list[dict]:
    """What a dashboard and the root's agent need of every app."""
    found = []
    for mount in root.mounts():
        app = contract(root, mount)
        found.append({"name": mount.name, "title": mount.title or app.title, "kind": app.title, "purpose": mount.purpose,
                      "description": app.extra.get("description", ""), "setup": (app.extra.get("setup") or {}).get("ask", {}),
                      "icon": app.extra.get("icon", ""), "image": app.extra.get("image", ""), "module": (app.extra.get("frontend") or {}).get("module", ""),
                      "demo": ((app.extra.get("frontend") or {}).get("demo") or {}).get("module", ""),
                      "base": f"apps/{mount.name}/", "skill": str(app.folder), "folder": mount.workdir,
                      "workdir": str(root.workdir_of(mount)), "files": bool(app.files_list), "widgets": listed(app)})
    return found


def spoken(title, language: str = "en") -> str:
    """The name people read: a contract gives a text, or one per language."""
    return str(title.get(language) or title.get("en") or next(iter(title.values()), "")) if isinstance(title, dict) else str(title)


def event_types(root: Root) -> dict:
    """"app:type" -> {"title", "args"} for every event the apps of this root declare."""
    return {f"{mount.name}:{kind}": {"title": entry.get("title", kind), "args": entry.get("args", {})}
            for mount in root.mounts() for kind, entry in contract(root, mount).event_types.items()}


def _kept(root: Root, name: str):
    """The secrets of the app of this name, as the host gives them (vault_commands.kept)."""
    from vault_commands import kept  # it reads the contracts through this module
    found = kept(root)
    return lambda secret: found(name, secret)


def open_points(root: Root, only: str = "") -> list[dict]:
    """The check of every app, as its own contract defines it; only: of the app of this name alone.
    Empty text: nothing is open."""
    points = []
    for mount in (mount for mount in root.mounts() if not only or mount.name == only):
        app = contract(root, mount)
        missing = "" if root.workdir_of(mount).is_dir() else f"Working directory {root.workdir_of(mount)} is missing"
        cli = Cli(app, root.workdir_of(mount), secrets=_kept(root, mount.name))
        lines = [] if missing else open_lines(app, cli)  # the check runs once: it may be slow
        points.append({"name": mount.name, "title": mount.title or app.title, "open": missing or worded(app, lines),
                       "count": 1 if missing else len(lines)})  # how many points: the number on the app's tile
    return points
