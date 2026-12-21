"""efex was called aios until December 2026. A workspace made then keeps its state under the old name:
aios.json, aios.sqlite, aios.log and marks of aios in AGENTS.md. The first command that opens such a workspace
gives all of it the new name, so the workspace goes on as it was. The key of a vault is taken over where it is
read (key_rings.py)."""
from __future__ import annotations

import os
from pathlib import Path

import agents_file
from desk import Desk
from root import FILE

OLD = "aios"
NEW = "efex"
MARKS = (agents_file.START, agents_file.END, agents_file.KNOWN_START, agents_file.KNOWN_END,
         agents_file.WORK_START, agents_file.WORK_END)
STORE = ("sqlite-wal", "sqlite-shm", "sqlite", "log")  # the parts of the store before the store, the list last


def _moved(folder: Path, suffix: str) -> None:
    old, new = folder / f"{OLD}.{suffix}", folder / f"{NEW}.{suffix}"
    if old.exists() and not new.exists():
        os.replace(old, new)


def taken_over(folder: Path) -> bool:
    """True if the folder was a workspace of aios and is one of efex now. The list is renamed last: a run that
    stopped half way is done again by the next command, and each step can be done twice."""
    if (folder / FILE).exists() or not (folder / f"{OLD}.json").is_file():
        return False
    for suffix in STORE:
        _moved(folder, suffix)
    for path in (folder / "AGENTS.md", folder / agents_file.OWN / "AGENTS.md"):
        if path.is_file() and not path.is_symlink():
            text = path.read_text(encoding="utf-8")
            marked = text
            for mark in MARKS:  # the whole mark: its words named aios too
                marked = marked.replace(mark.replace(NEW, OLD), mark)
            if marked != text:
                path.write_text(marked, encoding="utf-8")
    if (folder / f"{NEW}.sqlite").exists():
        desk = Desk(folder)
        desk.run("update log set app = ? where app = ?", NEW, OLD)  # what the workspace itself logged
        desk.run("update log set source = ? where source = ?", NEW, OLD)
    _moved(folder, "json")
    return True
