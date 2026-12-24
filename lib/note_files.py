"""The notes of a context as the disk keeps them: one file <title>.md per note, in the folder of the
notes or in folders below it. A folder exists on its own, so an empty one stays.

Anyone may put a file there (an editor, Obsidian); so nothing is assumed about what lies there, and hidden
folders (.git, .obsidian) and links are no part of the notes."""
from __future__ import annotations

import os
import shutil
from datetime import datetime
from pathlib import Path
from typing import Iterator

from note_model import SUFFIX, Folder, Note
from root import RootError


class NoteFiles:
    def __init__(self, folder: Path) -> None:
        self.folder = folder

    def _walk(self) -> Iterator[tuple[Path, list[str]]]:
        """Every folder of the notes, the top first, each with the names of its files."""
        for here, folders, files in os.walk(self.folder):
            folders[:] = sorted(name for name in folders if not name.startswith(".") and not (Path(here) / name).is_symlink())
            yield Path(here), sorted(files)

    def _place(self, path: Path) -> Folder:
        return Folder("/".join(path.relative_to(self.folder).parts))

    def paths(self) -> list[Path]:
        """The file of every note."""
        return [here / name for here, files in self._walk() for name in files if name.endswith(SUFFIX) and not name.startswith(".")]

    def _read(self, path: Path) -> Note:
        changed = datetime.fromtimestamp(path.stat().st_mtime).isoformat(timespec="seconds")
        return Note(path.stem, path.read_text(encoding="utf-8", errors="replace").strip(), self._place(path.parent), changed)

    def path_of(self, note: Note) -> Path:
        return self.folder / note.folder.path / f"{note.title}{SUFFIX}"

    def all(self) -> list[Note]:
        return sorted((self._read(path) for path in self.paths()), key=lambda note: note.title.casefold())

    def by_title(self, title: str) -> Note | None:
        return next((note for note in self.all() if note.title.casefold() == title.casefold()), None)

    def get(self, reference: str) -> Note:
        """The note an exact title names, or an id."""
        return self.select(self.all(), reference)

    @staticmethod
    def select(notes: list[Note], reference: str) -> Note:
        wanted = " ".join(str(reference).split())
        named = [note for note in notes if note.title.casefold() == wanted.casefold()] or [note for note in notes if note.id.value == wanted]
        if not named:
            raise RootError(f"No note {reference!r}")
        if len(named) != 1:
            raise RootError(f"Ambiguous note {reference!r}. Check paths with note-health first.")
        return named[0]

    def found(self, words: str, limit: int = 30) -> list[Note]:
        """Notes that hold every word, those with the first word in the title first."""
        parts = words.casefold().split()[:8]
        hits = [note for note in self.all() if all(part in note.title.casefold() or part in note.content.casefold() for part in parts)]
        return sorted(hits, key=lambda note: bool(parts) and parts[0] not in note.title.casefold())[:limit]

    def save(self, note: Note) -> Note:
        """Writes the note as its file, new or over what was there."""
        path = self.path_of(note)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(note.content + "\n", encoding="utf-8")
        return self._read(path)

    def shift(self, note: Note, title: str, folder: Folder) -> Note:
        """Another title or another place for the note: its file is renamed, its content stays."""
        target = self.folder / folder.path / f"{title}{SUFFIX}"
        target.parent.mkdir(parents=True, exist_ok=True)
        self.path_of(note).rename(target)
        return self._read(target)

    def remove(self, note: Note) -> None:
        self.path_of(note).unlink()

    def folders(self) -> list[Folder]:
        found = [self._place(here) for here, _ in self._walk() if here != self.folder]
        return sorted(found, key=lambda folder: folder.path.casefold())

    def place(self, folder: Folder) -> Folder:
        """The folder as the disk writes it, whatever case it was asked in. What is not there stays as asked."""
        at = Folder("")
        for name in folder.names():
            there = self.folder / at.path
            kept = [entry.name for entry in there.iterdir() if entry.is_dir() and entry.name.casefold() == name.casefold()] if there.is_dir() else []
            at = at.child(kept[0] if kept else name)
        return at

    def has_folder(self, folder: Folder) -> bool:
        return (self.folder / self.place(folder).path).is_dir()

    def add_folder(self, folder: Folder) -> Folder:
        """The folder and every folder above it, where they are not there yet."""
        kept = self.place(folder)
        (self.folder / kept.path).mkdir(parents=True, exist_ok=True)
        return kept

    def move_folder(self, old: Folder, new: Folder) -> None:
        (self.folder / old.path).rename(self.folder / new.path)

    def remove_folder(self, folder: Folder) -> None:
        """Takes the folder away with everything in it."""
        shutil.rmtree(self.folder / folder.path)
