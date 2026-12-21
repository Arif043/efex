"""The subagents of the workspace's agent lay as copies in the root once, then in the folder its agent starts in.
The host puts them into the user's own folders now (host/subagents.py: lent), as it does for every app.
What is left here takes the old copies out."""
from __future__ import annotations

from pathlib import Path

from host.agents import KINDS

PLACES = tuple((kind.shelf[0], f"*{kind.shelf[1]}") for kind in KINDS if kind.shelf)  # where in the root, which form


def cleared(source: Path, folder: Path) -> None:
    """Takes the copies out of a folder they were put into once. Only files of the names efex wrote there."""
    for place, pattern in PLACES:
        for file in source.glob(pattern):
            (folder / place / file.name).unlink(missing_ok=True)
