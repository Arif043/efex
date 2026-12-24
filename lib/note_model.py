"""What the notes of a root's context hold: notes in Markdown that point to each other by their titles.

A note is one file, <title>.md, in the folder of the notes or in a folder below it. Nothing else is
kept: what links where is read from the notes whenever it is asked for."""
from __future__ import annotations

import hashlib
from dataclasses import dataclass

from root import RootError

SUFFIX = ".md"
MAX_TITLE, MAX_TEXT = 160, 200000
LONG_LINES = 200                    # beyond it a note holds more than one idea
BREAKS_LINK = "[]|#^\n"             # would break a link to the note
BREAKS_FILE = '/\\:*?"<>'           # could not be the name of a file on every system
MAX_FOLDER, MAX_DEPTH = 80, 6
NOT_IN_FOLDER = ':*?"<>|\n'         # what the name of a folder must not contain


@dataclass(frozen=True)
class NoteId:
    """Names a note where a title cannot stand: in an address and as a bare argument. Made from the title,
    so a note that is renamed has another one."""
    value: str

    @classmethod
    def of_title(cls, title: str) -> "NoteId":
        return cls(hashlib.sha1(title.casefold().encode("utf-8")).hexdigest()[:10])


@dataclass(frozen=True)
class Folder:
    """Where a note lies: the names of the folders from the top down, joined by "/". "" is the top itself."""
    path: str

    @classmethod
    def of(cls, text: str) -> "Folder":
        names = [" ".join(part.split()) for part in str(text or "").replace("\\", "/").split("/")]
        names = [name for name in names if name]
        bad = [name for name in names if len(name) > MAX_FOLDER or name.startswith(".") or any(sign in name for sign in NOT_IN_FOLDER)]
        if bad or len(names) > MAX_DEPTH:
            raise RootError(f"A folder lies at most {MAX_DEPTH} deep; a name has up to {MAX_FOLDER} characters, "
                            'no dot in front and none of : * ? " < > |')
        return cls("/".join(names))

    @property
    def top(self) -> bool:
        return not self.path

    def names(self) -> list[str]:
        return self.path.split("/") if self.path else []

    @property
    def name(self) -> str:
        return self.names()[-1] if self.path else ""

    @property
    def parent(self) -> "Folder":
        return Folder("/".join(self.names()[:-1]))

    def child(self, name: str) -> "Folder":
        return Folder(f"{self.path}/{name}" if self.path else name)

    def holds(self, other: "Folder") -> bool:
        """Whether other is this folder or lies somewhere below it."""
        mine, theirs = self.path.casefold(), other.path.casefold()
        return theirs == mine or theirs.startswith(mine + "/")


def title_of(text: str) -> str:
    """A title as notes are called: one line that can be the name of a file and breaks no link to it."""
    title = " ".join(str(text).split())
    bad = any(sign in title for sign in BREAKS_LINK + BREAKS_FILE) or title.startswith(".")
    if not title or len(title) > MAX_TITLE or bad:
        raise RootError(f"A title has 1 to {MAX_TITLE} characters, no dot in front and none of "
                        '[ ] | # ^ / \\ : * ? " < >')
    return title


def text_of(text: str) -> str:
    if len(text) > MAX_TEXT:
        raise RootError(f"A note holds at most {MAX_TEXT} characters")
    return text.strip()


@dataclass(frozen=True)
class Note:
    title: str
    content: str
    folder: Folder = Folder("")
    updated: str = ""

    @property
    def id(self) -> NoteId:
        return NoteId.of_title(self.title)

    def revision(self) -> str:
        """Fingerprint of the Markdown as a writer read it, independent of Git availability."""
        return hashlib.sha256(self.content.encode()).hexdigest()

    def lines(self) -> int:
        return len(self.content.splitlines())
