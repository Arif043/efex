"""The files an app keeps, for whoever shows the files of several apps in one place. The app says what
its files are, through commands its contract names: the host lists, opens and saves only through them,
so a file is never changed behind the back of the app that keeps it."""
from __future__ import annotations

from pathlib import Path

from . import files
from .contract import HostError
from .core import Json, Request
from .routes import fill

MAX_TEXT = 2_000_000


def _command(mount, parts: tuple, values: dict) -> list[str]:
    if not parts:
        raise HostError(f"{mount.app.title} keeps no files a page may ask for")
    return fill(parts, values)


def listed(host, mount, request: Request) -> Json:
    """What lies in a folder of the app: {"folders": [{name, title}], "files": [{name, title, size, modified, editable}]}."""
    return Json(mount.cli.json(_command(mount, mount.app.files_list, {"folder": request.query.get("folder", "")})))


def opened(host, mount, request: Request):
    """One file as the browser may show it."""
    found = mount.cli.json(_command(mount, mount.app.files_open, {"name": str(request.json().get("name", ""))}))
    return files.hand_back(Path(str(found.get("path", ""))))


def saved(host, mount, request: Request) -> Json:
    """A new text for a file the app lets be changed. The app checks it and may refuse."""
    body = request.json()
    text = body.get("text")
    if not isinstance(text, str) or len(text) > MAX_TEXT:
        raise HostError("A file is saved as text of at most 2 MB")
    done = mount.cli.call(_command(mount, mount.app.files_save, {"name": str(body.get("name", ""))}), text)
    host.wake(mount)
    if done.returncode != 0:
        raise HostError(done.stderr.strip().removeprefix("Error: ") or "The file was not saved")
    return Json({"saved": True})
