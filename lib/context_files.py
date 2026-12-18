"""The files of the context as the disk keeps them: any document (a PDF, a picture, a table) in `context/files/`
of the root or in folders below it. Unlike the notes they are kept without versions: a file that is removed is
gone.

A file is named by its path below that folder, "Contracts/Lease.pdf". Anyone may put a file there (an editor,
the Finder); so nothing is assumed about what lies there, and hidden files and folders and links are no part of
it. A name from outside never leads out of the folder."""
from __future__ import annotations

import os
import shutil
from datetime import datetime
from pathlib import Path

from note_model import Folder
from root import RootError

MAX_NAME = 120
NOT_IN_NAME = '/\\:*?"<>|\n'   # could not be the name of a file on every system


def name_of(text: str) -> str:
    """The name a file is kept under: its last part, one line, no dot in front."""
    name = " ".join(str(text).replace("\\", "/").rsplit("/", 1)[-1].split())
    if not name or len(name) > MAX_NAME or name.startswith(".") or any(sign in name for sign in NOT_IN_NAME):
        raise RootError(f"A file's name has 1 to {MAX_NAME} characters, no dot in front and none of "
                        '/ \\ : * ? " < > |')
    return name


class ContextFiles:
    def __init__(self, folder: Path) -> None:
        self.folder = folder

    def _hidden(self, path: Path) -> bool:
        return any(part.startswith(".") for part in path.relative_to(self.folder).parts) or path.is_symlink()

    def _name(self, path: Path) -> str:
        return "/".join(path.relative_to(self.folder).parts)

    def _at(self, name: str) -> Path:
        """The file a name means. Only a file that is there, inside the folder, and not hidden."""
        parts = [part for part in str(name or "").replace("\\", "/").split("/") if part]
        path = self.folder.joinpath(*parts) if parts else self.folder
        inside = path.resolve().is_relative_to(self.folder.resolve())
        if not parts or ".." in parts or not inside or not path.is_file() or self._hidden(path):
            raise RootError(f"No file {name!r} in the context. See: file-list")
        return path

    def _free(self, folder: Path, name: str) -> Path:
        """A second file of the same name gets a number: nothing is overwritten."""
        stem, suffix = Path(name).stem, Path(name).suffix
        names = (name if nr == 0 else f"{stem}-{nr + 1}{suffix}" for nr in range(1000))
        return next(folder / free for free in names if not (folder / free).exists())

    def _entry(self, path: Path) -> dict:
        stat = path.stat()
        return {"name": self._name(path), "title": path.name, "folder": self._name(path.parent) if path.parent != self.folder else "", "size": stat.st_size,
                "modified": datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="seconds")}

    def all(self) -> list[dict]:
        """Every file, in every folder."""
        found = []
        for here, folders, files in os.walk(self.folder):
            folders[:] = sorted(name for name in folders if not name.startswith(".") and not (Path(here) / name).is_symlink())
            found += [self._entry(Path(here) / name) for name in sorted(files, key=str.casefold)
                      if not name.startswith(".") and not (Path(here) / name).is_symlink()]
        return found

    def folders(self) -> list[str]:
        """Every folder, empty ones too, from the top down: "Contracts", "Contracts/2027"."""
        found = []
        for here, folders, _ in os.walk(self.folder):
            folders[:] = sorted((name for name in folders if not name.startswith(".") and not (Path(here) / name).is_symlink()), key=str.casefold)
            found += [self._name(Path(here) / name) for name in folders]
        return sorted(found, key=str.casefold)

    def tree(self) -> dict:
        """Everything at once, for a page that draws the folders as a tree: {"folders": [paths], "files": [entries]}."""
        return {"folders": self.folders(), "files": self.all()}

    def _folder(self, folder: str) -> Path:
        """A folder a name means, made of checked names: it never leads out."""
        place = Folder.of(folder)
        if place.top:
            raise RootError("Name the folder, from the top down: \"Contracts/2027\"")
        return self.folder / place.path

    def add_folder(self, folder: str) -> str:
        path = self._folder(folder)
        path.mkdir(parents=True, exist_ok=True)
        return self._name(path)

    def remove_folder(self, folder: str) -> int:
        """Takes a folder away with everything in it. Returns how many files went with it."""
        path = self._folder(folder)
        if not path.is_dir() or path.is_symlink():
            raise RootError(f"No folder {folder!r} in the files of the context")
        lost = sum(1 for _, _, files in os.walk(path) for name in files if not name.startswith("."))
        shutil.rmtree(path)
        return lost

    def listed(self, folder: str = "") -> dict:
        """What lies in one folder, the top without one: {"folders": [{name, title}], "files": [{name, title, size, modified}]}."""
        place = Folder.of(folder)
        here = self.folder / place.path
        if not here.is_dir():
            return {"folders": [], "files": []}
        entries = sorted((entry for entry in here.iterdir() if not entry.name.startswith(".") and not entry.is_symlink()),
                         key=lambda entry: entry.name.casefold())
        return {"folders": [{"name": self._name(entry), "title": entry.name} for entry in entries if entry.is_dir()],
                "files": [self._entry(entry) for entry in entries if entry.is_file()]}

    def found(self, words: str, limit: int = 30) -> list[dict]:
        """Files whose name holds every word."""
        parts = words.casefold().split()[:8]
        return [entry for entry in self.all() if all(part in entry["name"].casefold() for part in parts)][:limit]

    def path(self, name: str) -> Path:
        return self._at(name)

    def add(self, source: Path, folder: str = "", name: str = "") -> str:
        """Copies a file into the context. Returns the name it is kept under."""
        if not source.is_file():
            raise RootError(f"No file at {source}")
        place = self.folder / Folder.of(folder).path
        place.mkdir(parents=True, exist_ok=True)
        target = self._free(place, name_of(name or source.name))
        shutil.copyfile(source, target)
        return self._name(target)

    def move(self, name: str, to: str | None = None, new: str = "") -> str:
        """Another folder or another name for a file. Returns the name it is kept under now."""
        path = self._at(name)
        place = self.folder / Folder.of(to).path if to is not None else path.parent
        wanted = name_of(new or path.name)
        if place == path.parent and wanted == path.name:
            return self._name(path)
        place.mkdir(parents=True, exist_ok=True)
        target = self._free(place, wanted)
        path.rename(target)
        return self._name(target)

    def remove(self, name: str) -> None:
        path = self._at(name)
        path.unlink()
