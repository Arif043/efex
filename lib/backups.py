"""The backups of a workspace: <root>/_backups/<id>/ holds one folder per app, one for what efex itself keeps
(backup_workspace.py) and backup.json, which says what is in it.

Every app writes its own copy: efex names it an empty folder and runs the command its contract names under
`backup.save`. Nothing of an app is copied by efex itself, so an app decides alone what belongs to it and how a
database is copied while it is written to. A backup that is being made lies under a name with a dot in front
and is moved into place when it is whole: what is listed is never half of one."""
from __future__ import annotations

import json
import os
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path

from root import Root, RootError

FOLDER = "_backups"
FILE = "backup.json"
ID = re.compile(r"\d{8}-\d{6}(-\d{1,3})?")  # the moment it was begun, and a number if that second is taken
EMPTY = "empty"  # the app has kept nothing yet and its command says so: no fault, and nothing to save
SAVED, FAILED, NONE = "saved", "failed", "none"  # none: the app names no backup in its contract; of the workspace: it was not asked for


def folder(root: Root) -> Path:
    return root.folder / FOLDER


def size(path: Path) -> int:
    """The bytes of every file below path."""
    return sum(file.stat().st_size for file in path.rglob("*") if file.is_file() and not file.is_symlink())


def cleared(folder: Path) -> None:
    """Removes a folder. On a disk like exFAT macOS takes the "._" file away with the file it belongs to, so one that is
    gone already when its turn comes is no fault."""
    def failed(_, path, error) -> None:
        error = error if isinstance(error, BaseException) else error[1]
        if not isinstance(error, FileNotFoundError):
            raise error
    shutil.rmtree(folder, **{"onexc" if sys.version_info >= (3, 12) else "onerror": failed})


class Backups:
    def __init__(self, at: Path) -> None:
        self._at = at

    def begun(self, now: datetime) -> tuple[str, Path]:
        """(id, the folder the apps write into): hidden until `kept` puts it in place."""
        stamp = now.strftime("%Y%m%d-%H%M%S")
        taken = lambda name: (self._at / name).exists() or (self._at / f".{name}").exists()  # noqa: E731
        name = next(name for name in (stamp, *(f"{stamp}-{count}" for count in range(2, 999))) if not taken(name))
        held = self._at / f".{name}"
        held.mkdir(parents=True)
        return name, held

    def kept(self, name: str, held: Path, made: str, apps: list[dict], workspace: dict, auto: bool = False) -> dict:
        """Writes what the backup holds and puts it in place. workspace: what efex itself keeps, as an app's part.
        auto: nobody asked for it, it was made by the clock (backup_plan.py)."""
        (held / FILE).write_text(json.dumps({"id": name, "made": made, "auto": auto, "workspace": workspace, "apps": apps}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(held, self._at / name)
        return self.one(name)

    def dropped(self, held: Path) -> None:
        """A backup that was begun and holds nothing."""
        shutil.rmtree(held, ignore_errors=True)

    def path(self, name: str) -> Path:
        if not ID.fullmatch(str(name)) or not (self._at / name / FILE).is_file():
            raise RootError(f"No backup '{name}'. See 'backups'.")
        return self._at / name

    def one(self, name: str) -> dict:
        at = self.path(name)
        try:
            said = json.loads((at / FILE).read_text(encoding="utf-8"))
        except ValueError as error:
            raise RootError(f"{at / FILE} is not readable JSON ({error})") from None
        return {"id": name, "made": str(said.get("made", "")), "apps": list(said.get("apps", [])), "bytes": size(at), "auto": said.get("auto") is True,
                "workspace": dict(said.get("workspace") or {"state": NONE, "error": "", "bytes": 0})}

    def all(self) -> list[dict]:
        """Every backup that is whole, the newest first."""
        names = sorted((entry.name for entry in self._at.iterdir() if ID.fullmatch(entry.name) and (entry / FILE).is_file()), reverse=True) \
            if self._at.is_dir() else []
        return [self.one(name) for name in names]

    def remove(self, name: str) -> None:
        cleared(self.path(name))
