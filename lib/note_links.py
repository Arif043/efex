"""Links between notes. A link is written into a note as [[Title]], [[Title|label]] or [[Title#heading]];
which notes it joins is read from the notes, never kept beside them."""
from __future__ import annotations

import re
from dataclasses import dataclass

from note_model import Note

WIKI = re.compile(r"\[\[([^\]|]+)((?:\|[^\]]+)?)\]\]")


def _title(target: str) -> str:
    """The title a link names, without the heading or block behind it."""
    return " ".join(re.split(r"[#^]", target, maxsplit=1)[0].split())


def targets(content: str) -> list[str]:
    """The titles a note links to, each once, in the order they appear."""
    found = [_title(match[1]) for match in WIKI.finditer(content)]
    return list(dict.fromkeys(title for title in found if title))


def renamed(content: str, old: str, new: str) -> str:
    """The content with every link to the title 'old' pointing to 'new'. Label and heading stay."""
    def swapped(match: re.Match) -> str:
        if _title(match[1]).casefold() != old.casefold():
            return match[0]
        rest = match[1][len(match[1].split("#", 1)[0].split("^", 1)[0]):]
        return f"[[{new}{rest}{match[2]}]]"
    return WIKI.sub(swapped, content)


@dataclass(frozen=True)
class Link:
    source: Note
    title: str              # as the source writes it
    target: Note | None     # None: the note it names is not written yet


def between(notes: list[Note]) -> list[Link]:
    """Every link of every note. A note does not link to itself."""
    known = {note.title.casefold(): note for note in notes}
    found = [Link(note, title, known.get(title.casefold())) for note in notes for title in targets(note.content)]
    return [link for link in found if link.target is not link.source]
