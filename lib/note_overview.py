"""What a person or a frontend sees of the notes of the context. It reads and changes nothing."""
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
            missing.setdefault((link.source.folder.path, link.source.title), []).append(link.title)
            continue
        out[source] = out.get(source, 0) + 1
        back[link.target.id.value] = back.get(link.target.id.value, 0) + 1
    return out, back, missing


def notes(files: NoteFiles) -> dict:
    """All the notes without contents. A note nothing links to and that links to nothing stands alone."""
    found = files.all()
    out, back, missing = _counts(between(found))
    listed = [{"id": n.id.value, "title": n.title, "links": out.get(n.id.value, 0), "backlinks": back.get(n.id.value, 0),
               "lines": n.lines(), "updated": n.updated, "folder": n.folder.path} for n in found]
    return {"notes": listed, "issues": _issues(found, out, back, missing), "folders": [folder.path for folder in files.folders()]}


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


def _issues(found: list[Note], out: dict, back: dict, missing: dict) -> list[dict]:
    """The sidebar and note-check use the same snapshot, including files added outside efex."""
    groups = {}
    for note in found:
        groups.setdefault(note.title.casefold(), []).append(note)
    issues = []
    for group in groups.values():
        if len(group) > 1:
            paths = ["/".join(filter(None, (n.folder.path, f"{n.title}.md"))) for n in group]
            issues.append({"kind": "duplicate", "title": group[0].title, "paths": paths})
    for n in found:
        key = n.id.value
        # A title shared by several files cannot safely open one of them by id.
        source = _named(n) if len(groups[n.title.casefold()]) == 1 else {"title": n.title, "folder": n.folder.path}
        issues.extend({**source, "kind": "missing", "target": title} for title in missing.get((n.folder.path, n.title), []))
        if len(found) > 1 and not out.get(key) and not back.get(key):
            issues.append({**source, "kind": "alone"})
        if n.lines() > LONG_LINES:
            issues.append({**source, "kind": "long", "lines": n.lines(), "limit": LONG_LINES})
    return issues


def _message(issue: dict) -> str:
    if issue["kind"] == "duplicate":
        paths = issue["paths"]
        return f"is there {len(paths)} times ({', '.join(paths)}); a title is there once: merge them"
    if issue["kind"] == "missing":
        return f"links to [[{issue['target']}]], which does not exist"
    if issue["kind"] == "alone":
        return "stands alone: it links to no note and no note links to it"
    return f"has {issue['lines']} lines, more than {issue['limit']}: split it into several notes"


def issues(found: list[Note], links: list[Link]) -> list[dict]:
    return _issues(found, *_counts(links))


def open_lines(files: NoteFiles) -> list[str]:
    """What breaks the rules of the Zettelkasten: links to nothing, notes that stand alone, notes too long,
    a title that is there twice."""
    found = files.all()
    return [f"{MARK} {issue['title']}: {_message(issue)}" for issue in issues(found, between(found))]
