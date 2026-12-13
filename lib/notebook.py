"""What is done with the notes of a context: notes are written, renamed, moved and removed, folders arranged.
A title is there once, whatever its case and its folder, and a link follows the note it names."""
from __future__ import annotations

from note_files import NoteFiles
from note_links import renamed
from note_model import Folder, Note, text_of, title_of
from root import RootError


class Notebook:
    def __init__(self, files: NoteFiles) -> None:
        self.files = files

    def _free(self, title: str, but: Note | None = None) -> None:
        taken = self.files.by_title(title)
        if taken and (but is None or taken.title.casefold() != but.title.casefold()):
            raise RootError(f"A note '{taken.title}' exists already. Knowledge lives in one place: extend that note instead.")

    def add(self, title: str, content: str = "", folder: str = "") -> Note:
        """A new note, in the folder named (made if it is not there yet) or at the top."""
        new = title_of(title)
        self._free(new)
        return self.files.save(Note(new, text_of(content), self.files.add_folder(Folder.of(folder))))

    def write(self, note: Note, content: str) -> Note:
        """A new content for the note. The one before is gone."""
        return self.files.save(Note(note.title, text_of(content), note.folder))

    def rename(self, note: Note, title: str) -> Note:
        """A new title. Every link to the note follows, so none breaks."""
        new = title_of(title)
        self._free(new, but=note)
        self.files.shift(note, new, note.folder)
        for other in self.files.all():
            followed = renamed(other.content, note.title, new)
            if followed != other.content:
                self.files.save(Note(other.title, followed, other.folder))
        return self.files.get(new)

    def move(self, note: Note, folder: str) -> Note:
        """Puts the note into another folder, made if it is not there yet; "" is the top."""
        return self.files.shift(note, note.title, self.files.add_folder(Folder.of(folder)))

    def remove(self, note: Note) -> None:
        self.files.remove(note)

    def _existing(self, path: str) -> Folder:
        folder = Folder.of(path)
        if folder.top or not self.files.has_folder(folder):
            raise RootError(f"No folder '{folder.path}'")
        return self.files.place(folder)

    def add_folder(self, path: str) -> Folder:
        if Folder.of(path).top:
            raise RootError("A folder needs a name")
        return self.files.add_folder(Folder.of(path))

    def rename_folder(self, path: str, to: str) -> Folder:
        """Another name or another place for the folder; what is in it goes with it."""
        old, new = self._existing(path), Folder.of(to)
        if new.top or old.holds(new):
            raise RootError("A folder cannot be moved to the top itself or into itself")
        if self.files.has_folder(new):
            raise RootError(f"A folder '{self.files.place(new).path}' exists already")
        target = self.files.add_folder(new.parent).child(new.name)
        self.files.move_folder(old, target)
        return target

    def clear(self, path: str) -> list[Note]:
        """Removes a folder with everything in it. Returns the notes that are gone; links to them lead to
        nothing afterwards."""
        gone = self._existing(path)
        lost = [note for note in self.files.all() if gone.holds(note.folder)]
        self.files.remove_folder(gone)
        return lost
