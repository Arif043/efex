"""The files an app keeps, for whoever shows the files of several apps in one place. The app says what
its files are, through commands its contract names: the host lists and opens only through them. A page may add a
file only to an app that names a command for it (`files.add`): the host holds the upload in a folder of its own
for as long as that command runs, and never writes into the app's folders itself. A file is a document someone
put there; a text an app works with lies in its database."""
from __future__ import annotations

import tempfile
from pathlib import Path
from urllib.parse import unquote

from . import files
from .contract import HostError
from .attachments import PIECE, UNSAFE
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


MAX_FILE = 200_000_000


def added(host, mount, request: Request) -> Json:
    """A file the page uploads: the bytes are the body, its name and folder come in the headers x-name and
    x-folder. The app's command takes it from where the host holds it; what it prints is the answer."""
    if not mount.app.files_add:  # refused before anything is read
        raise HostError(f"{mount.app.title} takes no files from a page")
    if request.length <= 0 or request.length > MAX_FILE:
        raise HostError("The file is empty" if request.length <= 0 else "The file is too large")
    name = unquote(request.headers.get("x-name") or "")
    clean = UNSAFE.sub("_", name.replace("\\", "/").rsplit("/", 1)[-1]).strip(" .")[:120] or "file"
    with tempfile.TemporaryDirectory(prefix="host-upload-") as folder:
        held = Path(folder) / clean
        with held.open("wb") as file:
            for left in range(request.length, 0, -PIECE):
                file.write(request.stream.read(min(PIECE, left)))
        values = {"path": str(held), "name": name, "folder": unquote(request.headers.get("x-folder") or "")}
        done = mount.cli.call(fill(mount.app.files_add, values), "", {"HOST_USER": request.user} if request.user else None)
    if done.returncode != 0:
        raise HostError(done.stderr.strip().removeprefix("Error: ") or "The file could not be added")
    host.changed(mount)
    return Json({"output": done.stdout.strip()})
