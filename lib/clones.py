"""Several apps of one skill in a root. A skill holds no state, so it may work in more than one folder: 'clone'
puts a second app of the same skill beside one that is there, with an empty folder of its own, and 'describe'
says what an app is called and what it is for. Whoever has two of a kind must say which is for what: the agent
of the workspace chooses by that sentence."""
from __future__ import annotations

import json
import re
from dataclasses import replace
from pathlib import Path

from hostkit import Cli
from hostkit.routes import fill

import commands
from apps import contract
from root import NAME, Mount, Root, RootError

SPELLED = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def name_of(title: str, taken: set) -> str:
    """The name of an app as an address and a folder carry it, made from what people call it."""
    word = re.sub(r"[^a-z0-9]+", "-", title.lower().translate(SPELLED)).strip("-")[:28].strip("-")
    word = word if NAME.fullmatch(word) else f"app-{word}".strip("-")
    return next(name for name in (word, *(f"{word}-{count}" for count in range(2, 99))) if name not in taken)


def _text(value: str | None, what: str) -> str:
    said = " ".join((value or "").split())
    if not said:
        raise RootError(f"{what} is missing")
    return said


def _answers(app, given: str | None) -> dict:
    """What the skill asks before it makes an empty store, answered: every question, and only what it offers."""
    asked = (app.extra.get("setup") or {}).get("ask") or {}
    try:
        answers = json.loads(given or "{}")
    except ValueError:
        raise RootError("--setup takes JSON, e.g. '{\"industry\": \"neutral\"}'") from None
    for name, question in asked.items():
        if answers.get(name) not in question.get("choices", []):
            raise RootError(f"'{name}' must be one of: {', '.join(question.get('choices', []))}")
    return {name: answers[name] for name in asked}


def _made(app, workdir: Path, answers: dict) -> None:
    """The empty folder of the new app, and in it what the skill needs to begin, as its contract says under 'setup'."""
    if workdir.exists() and any(workdir.iterdir()):
        raise RootError(f"{workdir} is there already and not empty. Give the app another name.")
    workdir.mkdir(parents=True, exist_ok=True)
    run = (app.extra.get("setup") or {}).get("run")
    done = Cli(app, workdir).call(fill(tuple(run), answers)) if run else None
    if done is not None and done.returncode != 0:
        if not any(workdir.iterdir()):
            workdir.rmdir()
        raise RootError(f"The app could not set up its folder: {done.stderr.strip() or done.stdout.strip()}")


def _unlike(title: str, mounts: list, root: Root, but: str = "") -> str:
    """No two apps of a root are called the same."""
    shown = {(mount.title or contract(root, mount).title).casefold(): mount.name for mount in mounts if mount.name != but}
    if title.casefold() in shown:
        raise RootError(f"The app '{shown[title.casefold()]}' is called '{title}' already. Give this one a name of its own.")
    return title


def clone(root: Root, args) -> None:
    first, mounts = root.mount(args.name), root.mounts()
    app = contract(root, first)
    title = _unlike(_text(args.title, "What the new app is called (--title)"), mounts, root)
    purpose = _text(args.purpose, "What the new app is for (--purpose)")
    of_first = _text(args.original_purpose or first.purpose, f"What '{first.name}' is for from now on (--original-purpose)")
    new = Mount(name_of(title, {mount.name for mount in mounts}), first.skill, "", title, purpose)
    new = replace(new, workdir=new.name)
    _made(app, root.workdir_of(new), _answers(app, args.setup))
    at = mounts.index(first)
    commands.written(root, root.title(), [*mounts[:at], replace(first, purpose=of_first), new, *mounts[at + 1:]])
    print(f"App '{new.name}' cloned from '{first.name}': {title} works in {root.workdir_of(new)}")


def describe(root: Root, args) -> None:
    mount, mounts = root.mount(args.name), root.mounts()
    if args.title is None and args.purpose is None:
        raise RootError("Say what changes: --title, --purpose or both")
    title = mount.title if args.title is None else " ".join(args.title.split())
    purpose = mount.purpose if args.purpose is None else " ".join(args.purpose.split())
    changed = replace(mount, title=_unlike(title, mounts, root, but=mount.name) if title else "", purpose=purpose)
    commands.written(root, root.title(), [changed if other.name == mount.name else other for other in mounts])
    print(f"App '{mount.name}': {changed.title or contract(root, mount).title}" + (f", {purpose}" if purpose else ""))
