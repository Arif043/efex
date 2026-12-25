"""Which folder a command works on: --root, else $EFEX_DIR, else the current folder if it is a root. Where none of
them names one and a person sits at the terminal, they are asked; a program is never asked, it gets the current
folder and the command says what is wrong with it."""
from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Callable

from root import Root

USUAL = "~/workspace"
MAKES = ("start", "init")  # the commands that make a root where there is none
WITHOUT = ("doctor", "new-skill", "skill-check")  # those that have something to say or do without one: nobody is asked for it
HOME = Path(__file__).resolve().parent.parent  # the folder of efex itself


def _said(text: str) -> None:
    """To the error output: what a command prints may be read by another program."""
    print(text, file=sys.stderr, flush=True)


def _read(question: str) -> str:
    print(question, end="", file=sys.stderr, flush=True)
    line = sys.stdin.readline()
    if not line:
        raise EOFError
    return line.strip()


def _meant(answer: str) -> Path:
    """The folder a person typed or dragged into the terminal: with quotes around it, or a space written '\\ '."""
    return Path(answer.strip("'\"").replace("\\ ", " ")).expanduser().resolve()


def _refused(folder: Path) -> str:
    """Why no workspace can be made in this folder, or nothing."""
    if folder.exists() and not folder.is_dir():
        return f"{folder} is a file. Name a folder."
    if folder == HOME or HOME in folder.parents:
        return f"{folder} belongs to efex itself. A workspace lies outside it, so it stays when efex is updated."
    return ""


def _filled(folder: Path) -> bool:
    return folder.is_dir() and any(not entry.name.startswith(".") for entry in folder.iterdir())


def asked(command: str, read: Callable[[str], str] = _read) -> Path:
    """Asks till a folder is named that will do. Enter alone takes the usual one."""
    makes = command in MAKES
    _said("Which folder is your workspace? Everything of it lies there; a new one is made for you." if makes else "Which folder is your workspace?")
    while True:
        folder = _meant(read(f"Folder [{USUAL}]: ") or USUAL)
        if Root(folder).exists():
            return folder
        problem = _refused(folder) if makes else f"There is no workspace in {folder}. 'efex start' makes one."
        if problem:
            _said(problem)
        elif not _filled(folder) or read(f"{folder} holds other files already. Make the workspace there all the same? [y/N]: ").lower() in ("y", "yes", "j", "ja"):
            return folder


def folder_of(given: Path | None, command: str, env=os.environ, cwd: Path | None = None, person: bool | None = None,
              read: Callable[[str], str] = _read) -> Path:
    named = given or env.get("EFEX_DIR") or env.get("AIOS_DIR")
    here = (cwd or Path.cwd()).resolve()
    if named or Root(here).exists():
        return Path(named or here).expanduser().resolve()
    if command in WITHOUT:
        usual = Path(USUAL).expanduser()
        return usual.resolve() if Root(usual).exists() else here
    if not (sys.stdin.isatty() if person is None else person):
        return here
    folder = asked(command, read)
    _said(f"Name it yourself to skip this question: efex --root {folder} {command}\n")
    return folder
