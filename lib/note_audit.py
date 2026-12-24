"""Read-only reports, optional workspace-local baselines and the host's automatic structural check."""
from __future__ import annotations

import json
import re
import uuid
from datetime import datetime, timezone

import note_analysis as analysis
from agents_file import OWN
from note_commands import files_of
from note_history import History
from note_model import Note
from note_links import between
from note_overview import issues
from root import RootError


def _print(value):
    print(json.dumps(value, ensure_ascii=False, sort_keys=True))


def _identity(item):
    # A note that shrank from 230 to 210 lines is still the same open point.
    return json.dumps({k: v for k, v in item.items() if k not in ("lines", "limit")}, ensure_ascii=False, sort_keys=True)


def _snapshot(notes, findings):
    return {"files": {analysis.named(n)["path"]: n.revision() for n in notes},
            "issues": findings}


def _difference(before, after):
    old, new = before["files"], after["files"]
    was = {_identity(item): item for item in before["issues"]}
    now = {_identity(item): item for item in after["issues"]}
    return {"created": sorted(new.keys() - old.keys()), "removed": sorted(old.keys() - new.keys()),
            "edited": sorted(k for k in old.keys() & new.keys() if old[k] != new[k]),
            "introduced": [now[k] for k in sorted(now.keys() - was.keys())],
            "remaining": [now[k] for k in sorted(now.keys() & was.keys())],
            "resolved": [was[k] for k in sorted(was.keys() - now.keys())]}


def _load(path):
    if path.is_symlink() or not path.is_file():
        raise RootError("A baseline must be an existing regular file")
    data = json.loads(path.read_text(encoding="utf-8"))
    if (not isinstance(data, dict) or not isinstance(data.get("brief"), str)
            or not isinstance(data.get("files"), dict) or not isinstance(data.get("issues"), list)
            or not all(isinstance(item, dict) and "kind" in item for item in data["issues"])
            or not all(isinstance(digest, str) and re.fullmatch("[0-9a-f]{64}", digest) for digest in data["files"].values())):
        raise RootError("Invalid audit baseline")
    return data


def _runs(folder):
    runs, unreadable = [], []
    for path in folder.glob("*.json"):
        if not re.fullmatch("[0-9a-f]{32}", path.stem):
            continue
        try:
            brief = _load(path)["brief"]
            saved = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat()
            runs.append({"run": path.stem, "brief": brief, "saved": saved})
        except (RootError, OSError, ValueError):
            unreadable.append(path.stem)
    return {"runs": sorted(runs, key=lambda row: row["saved"], reverse=True), "unreadable": sorted(unreadable)}


def _original(files, note, baseline):
    """Match the actual baseline, even if several edits or an interruption followed it."""
    path = analysis.named(note)["path"]
    wanted = baseline["files"].get(path)
    if not wanted:
        raise RootError("No matching original path in this baseline. Check for a new, renamed or moved note.")
    if note.revision() == wanted:
        return {"path": path, "before": note.content, "revision": wanted}
    if (files.folder / ".git").is_dir():
        history = History(files.folder)
        for entry in history.of(path):
            text = history.at(entry["version"], entry["path"]).strip()
            if Note(note.title, text).revision() == wanted:
                return {"path": path, "before": text, "revision": wanted, "version": entry["version"]}
    raise RootError("No verified pre-edit text in history. Recover it from the original source before approval.")


def _baseline(root, args, current, files, notes):
    folder = root.folder / OWN / ".context-audits"
    if folder.is_symlink() or folder.parent.is_symlink():
        raise RootError("The audit folder must belong to this workspace")
    try:
        if args.runs:
            return _runs(folder)
        if args.begin is not None:
            brief = args.begin.strip()
            if not 1 <= len(brief) <= 2000:
                raise RootError("Give a brief of 1 to 2000 characters")
            run = uuid.uuid4().hex
            folder.mkdir(mode=0o700, parents=True, exist_ok=True)
            with (folder / f"{run}.json").open("x", encoding="utf-8") as file:
                json.dump({"brief": brief, **current}, file)
            return {"run": run, "brief": brief}
        run = args.since
        if not re.fullmatch("[0-9a-f]{32}", run):
            raise RootError("Use the run id from note-audit --begin")
        before = _load(folder / f"{run}.json")
        result = {"run": run, "brief": before["brief"], "changes": _difference(before, current)}
        if args.before is not None:
            result["original"] = _original(files, files.select(notes, args.before), before)
        return result
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        raise RootError(f"Cannot use audit baseline: {error}") from None


def report(root, args):
    files = files_of(root)
    if args.command == "note-audit":
        if args.before is not None and not args.since:
            raise RootError("Use --before with --since RUN")
        if args.runs:
            return _print(_baseline(root, args, None, files, []))
    notes = files.all()
    if args.command == "note-similar":
        return _print({"matches": analysis.similar(notes, args.text)})
    if args.command == "note-duplicates":
        return _print({"candidates": analysis.duplicates(notes)})
    if args.command == "note-sources":
        chosen = notes if args.note is None else [files.select(notes, args.note)]
        return _print({"notes": [analysis.sources(n) for n in chosen]})
    if args.command in ("note-related", "note-impact"):
        action = analysis.related if args.command == "note-related" else analysis.impact
        return _print(action(notes, files.select(notes, args.note)))
    if args.command == "note-health":
        result = analysis.health(notes)
        if args.note is not None:
            note = files.select(notes, args.note)
            result["focus"] = {**analysis.impact(notes, note), "before": note.content, "revision": note.revision()}
        return _print(result)
    if args.gate:
        findings = issues(notes, between(notes))
        for item in findings:
            print("NOTE " + _identity(item))
        if findings:
            raise SystemExit(1)
        return
    result = analysis.health(notes)
    if args.begin is not None or args.since is not None:
        result.update(_baseline(root, args, _snapshot(notes, result["issues"]), files, notes))
    result["candidates"] = analysis.duplicates(notes)
    _print(result)
