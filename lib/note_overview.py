"""What a person or a frontend sees of the knowledge base. It reads and changes nothing."""
from __future__ import annotations

from note_files import NoteFiles
from note_links import Link, between
from note_model import LONG_LINES, Note

MARK = "NOTE"   # begins every line of the check that is about a note


def _counts(links: list[Link]) -> tuple[dict, dict, dict]:
    """Per note (by its id): how many notes it links to, how many link to it, and the titles it names that
    are not written."""
    out, back, missing = {}, {}, {}
    for link in links:
        source = link.source.id.value
        if link.target is None:
            missing.setdefault(source, []).append(link.title)
            continue
        out[source] = out.get(source, 0) + 1
        back[link.target.id.value] = back.get(link.target.id.value, 0) + 1
    return out, back, missing


def notes(files: NoteFiles) -> dict:
    """The whole knowledge base without contents. A note nothing links to and that links to nothing stands alone."""
    found = files.all()
    out, back, _ = _counts(between(found))
    listed = [{"id": n.id.value, "title": n.title, "links": out.get(n.id.value, 0), "backlinks": back.get(n.id.value, 0),
               "lines": n.lines(), "updated": n.updated, "folder": n.folder.path} for n in found]
    return {"notes": listed, "folders": [folder.path for folder in files.folders()]}


def _named(note: Note) -> dict:
    return {"id": note.id.value, "title": note.title}


def note(files: NoteFiles, found: Note) -> dict:
    links = between(files.all())
    going = [link for link in links if link.source.title == found.title]
    coming = {link.source.title: link.source for link in links if link.target and link.target.title == found.title}
    return {"id": found.id.value, "title": found.title, "content": found.content, "updated": found.updated, "folder": found.folder.path,
            "links": [_named(link.target) for link in going if link.target], "missing": [link.title for link in going if not link.target],
            "backlinks": [_named(coming[title]) for title in sorted(coming, key=str.casefold)]}


def graph(files: NoteFiles) -> dict:
    """Every note as a point and every link as a line. A title that is linked to but not written yet is a
    point too, marked as missing, so the gaps of the knowledge show."""
    found = files.all()
    links = between(found)
    out, back, _ = _counts(links)
    nodes = [{"id": n.id.value, "title": n.title, "weight": out.get(n.id.value, 0) + back.get(n.id.value, 0), "missing": False} for n in found]
    wanted = sorted({link.title.casefold(): link.title for link in links if not link.target}.items())
    ghosts = [{"id": f"?{key}", "title": title, "weight": 1, "missing": True} for key, title in wanted]
    lines = sorted({(link.source.id.value, link.target.id.value if link.target else f"?{link.title.casefold()}") for link in links})
    return {"nodes": nodes + ghosts, "lines": [list(line) for line in lines]}


def _excerpt(found: Note, words: str) -> str:
    """The line of the note that holds the first word, else its first line of text."""
    first = (words.casefold().split() or [""])[0]
    lines = [line.strip() for line in found.content.splitlines() if line.strip() and not line.startswith("#")]
    return next((line for line in lines if first and first in line.casefold()), lines[0] if lines else "")[:160]


def found(files: NoteFiles, words: str) -> dict:
    return {"notes": [{**_named(n), "excerpt": _excerpt(n, words)} for n in files.found(words)]}


def _twice(files: NoteFiles) -> list[str]:
    """Titles that are there more than once: someone put a file beside the notes that names an existing one."""
    held = {}
    for path in files.paths():
        held.setdefault(path.stem.casefold(), []).append(path)
    return [f"{MARK} {paths[0].stem}: is there {len(paths)} times ({', '.join(str(path.relative_to(files.folder)) for path in paths)}); "
            "a title is there once: merge them" for paths in held.values() if len(paths) > 1]


def open_lines(files: NoteFiles) -> list[str]:
    """What breaks the rules of the Zettelkasten: links to nothing, notes that stand alone, notes too long,
    a title that is there twice."""
    found = files.all()
    out, back, missing = _counts(between(found))
    lines = _twice(files)
    for n in found:
        head, key = f"{MARK} {n.title}:", n.id.value
        lines += [f"{head} links to [[{title}]], which does not exist" for title in missing.get(key, [])]
        if len(found) > 1 and not out.get(key) and not back.get(key):
            lines.append(f"{head} stands alone: it links to no note and no note links to it")
        if n.lines() > LONG_LINES:
            lines.append(f"{head} has {n.lines()} lines, more than {LONG_LINES}: split it into several notes")
    return lines
