"""Local evidence for the context agent. All reports use a single reading of the notes."""
from __future__ import annotations

import math
import re
from collections import Counter, defaultdict

from note_links import between
from note_model import Note, SUFFIX
from note_overview import issues
from root import RootError

SOURCE = re.compile(r"^\s*(?:[-*>]\s+)?(?:\*\*)?(?:sources?|quellen?|kaynak(?:lar)?)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$", re.I)
COMMON = set("the and that for from this with are have has der die das des den dem ein eine einer und von für mit ist "
             "sind wird werden aus sich auf auch zum zur bei nach als oder siehe gehört link links see also bir ile için".split())


def named(note: Note) -> dict:
    return {"title": note.title, "path": "/".join([*note.folder.names(), note.title + SUFFIX])}


def terms(text: str) -> set[str]:
    return {word for word in re.findall(r"[^\W_]+", text.casefold()) if (len(word) >= 3 or word.isdecimal()) and word not in COMMON}


def _body(note: Note) -> str:
    lines = [line for line in note.content.splitlines() if not line.startswith("# ") and not SOURCE.match(line)]
    return " ".join(" ".join(lines).casefold().split())


def sources(note: Note) -> dict:
    labels = []
    for line in note.content.splitlines():
        match = SOURCE.match(line)
        if match and match[1].strip():
            labels.append(match[1].strip())
    return {**named(note), "sources": labels}


def _match(left: set, right: set) -> dict:
    shared = left & right
    score = len(shared) / math.sqrt(len(left) * len(right)) if shared else 0
    return {"score": round(score, 4), "terms": sorted(shared)[:12]}


def similar(notes: list[Note], text: str) -> list:
    words = terms(text)
    if not words:
        raise RootError("Give a distinctive word of at least three letters or a number")
    hits = []
    for note in notes:
        match = _match(words, terms(note.title + " " + _body(note)))
        if match["score"]:
            hits.append({**named(note), **match})
    return sorted(hits, key=lambda hit: -hit["score"])[:20]


def duplicates(notes: list[Note]) -> list:
    """Compare bodies without the title or source. Index words to skip unrelated pairs."""
    bodies = [_body(n) for n in notes]
    words = [terms(body) for body in bodies]
    index = defaultdict(list)
    exact = defaultdict(list)
    pairs = []
    for i, body in enumerate(bodies):
        if not body:
            continue
        candidates = Counter(j for word in words[i] for j in index[word])
        matches = {j for j, count in candidates.items() if count >= 3}
        matches.update(exact[body])
        for j in sorted(matches):
            match = _match(words[j], words[i])
            same = bodies[j] == body
            if same or match["score"] >= 0.8:
                pairs.append({"left": named(notes[j]), "right": named(notes[i]), "same_body": same, **match})
        exact[body].append(i)
        for word in words[i]:
            index[word].append(i)
    return sorted(pairs, key=lambda pair: (not pair["same_body"], -pair["score"]))


def impact(notes: list[Note], note: Note) -> dict:
    links = between(notes)
    return {"note": named(note),
            "incoming": [named(link.source) for link in links if link.target is note],
            "outgoing": [named(link.target) for link in links if link.source is note and link.target],
            "missing": [link.title for link in links if link.source is note and not link.target]}


def related(notes: list[Note], note: Note) -> dict:
    edges = defaultdict(set)
    for link in between(notes):
        if link.target:
            edges[link.source.title].add(link.target.title)
            edges[link.target.title].add(link.source.title)
    direct = edges[note.title]
    words = terms(note.title + " " + _body(note))
    hits = []
    for other in notes:
        if other is note:
            continue
        match = _match(words, terms(other.title + " " + _body(other)))
        via = sorted(direct & edges[other.title])
        linked = other.title in direct
        if linked or via or match["score"]:
            hits.append({**named(other), "linked": linked, "via": via, **match})
    hits.sort(key=lambda hit: (not hit["linked"], -len(hit["via"]), -hit["score"]))
    return {"note": named(note), "related": hits[:20], "total": len(hits)}


def health(notes: list[Note]) -> dict:
    links = between(notes)
    findings = issues(notes, links)
    return {"notes": len(notes), "links": sum(link.target is not None for link in links),
            "counts": dict(Counter(item["kind"] for item in findings)), "issues": findings,
            "without_source_label": [named(n) for n in notes if not sources(n)["sources"]]}
