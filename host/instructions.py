"""What an app tells its agent, as a file in the folder the agent starts in.

Every kind of agent reads a file of the folder it starts in by itself, at every start and again after a long
conversation was shortened, and so does an agent a person starts there by hand. Which file, the kind says
(agents/: Agent.instructions). The host writes the app's instructions (contract.py: chat.instructions) between
two marks of AGENTS.md and makes the files the other kinds read links to it, so all read the same text. What
stands outside the marks belongs to whoever wrote it and stays.

The agents also read the files of the folders above. What stands there reaches every agent below; what is
meant for one agent alone stands in its own folder."""
from __future__ import annotations

from pathlib import Path

from .agents import KINDS

START = "<!-- host:instructions: written by the host at every start from the app's contract, do not edit -->"
END = "<!-- /host:instructions -->"
MAIN = "AGENTS.md"
FILES = (MAIN, *sorted({kind.instructions for kind in KINDS} - {MAIN}))  # the one that holds the text, then the links to it


def _kept(folder: Path) -> Path:
    """The file that holds the text: one that is there already and no link, else AGENTS.md."""
    return next((folder / name for name in FILES if (folder / name).is_file() and not (folder / name).is_symlink()), folder / FILES[0])


def _with(text: str, inner: str) -> str:
    """The text with the host's part replaced; a text without one gets it at the top."""
    block = f"{START}\n{inner}\n{END}"
    if START not in text or END not in text:
        return f"{block}\n\n{text}".rstrip("\n") + "\n"
    head, rest = text.split(START, 1)
    return f"{head}{block}{rest.split(END, 1)[1]}"


def placed(folder: Path, instructions: str) -> Path:
    """Writes the instructions into the folder and returns the file that holds them."""
    folder.mkdir(parents=True, exist_ok=True)
    path = _kept(folder)
    before = path.read_text(encoding="utf-8") if path.is_file() else ""
    after = _with(before, instructions.strip())
    if after != before:
        path.write_text(after, encoding="utf-8")
    for other in (folder / name for name in FILES):
        if not other.exists() and not other.is_symlink():
            other.symlink_to(path.name)
    return path
