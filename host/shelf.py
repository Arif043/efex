"""The files an app keeps, for whoever shows the files of several apps in one place. The app says what
its files are, through commands its contract names: the host lists and opens only through them. Nothing is
changed here. A file is a document someone put there; a text an app works with lies in its database."""
from __future__ import annotations

from pathlib import Path

from . import files
from .contract import HostError
from .core import Json, Request
from .routes import fill


def _command(mount, parts: tuple, values: dict) -> list[str]:
    if not parts:
        raise HostError(f"{mount.app.title} keeps no files a page may ask for")
    return fill(parts, values)


def listed(host, mount, request: Request) -> Json:
    """What lies in a folder of the app: {"folders": [{name, title}], "files": [{name, title, size, modified}]}."""
    return Json(mount.cli.json(_command(mount, mount.app.files_list, {"folder": request.query.get("folder", "")})))


def opened(host, mount, request: Request):
    """One file as the browser may show it."""
    found = mount.cli.json(_command(mount, mount.app.files_open, {"name": str(request.json().get("name", ""))}))
    return files.hand_back(Path(str(found.get("path", ""))))
