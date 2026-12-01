"""Files the user hands to the agent in a chat: a PDF, a photo, a recording.

They lie in a folder of this server start, outside the working directory of the app: nothing here is
kept. The agent reads them by path; `hint` tells it how the app keeps one for good."""
from __future__ import annotations

import re
import shutil
from pathlib import Path

from .contract import HostError

PIECE = 1_000_000
MAX_FILES = 10
CHAT = re.compile(r"[\w-]{1,64}")
UNSAFE = re.compile(r"[^\w.\- ()]")
MENTION = """[A note of the system, not of the user: these files are attached. Read them with your file tools;
look at an image as a picture. Answer in the language of the user's message below, not of this note.
{hint}{paths}]
"""


class Attachments:
    def __init__(self, folder: Path, hint: str = "") -> None:
        self._folder, self._hint = folder, hint.strip()

    def _of(self, chat: str) -> Path:
        if not CHAT.fullmatch(chat):
            raise HostError("A file needs the chat it belongs to")
        return self._folder / chat

    def _free(self, folder: Path, name: str) -> Path:
        """A second file of the same name gets a number, nothing is overwritten."""
        stem, suffix = Path(name).stem, Path(name).suffix
        names = (name if nr == 0 else f"{stem}-{nr + 1}{suffix}" for nr in range(1000))
        return next(folder / free for free in names if not (folder / free).exists())

    def save(self, chat: str, name: str, source, length: int) -> str:
        """Writes `length` bytes from `source` under a harmless name and returns that name.
        Copied in pieces: a file may be larger than the memory."""
        if length <= 0:
            raise HostError("The file is empty")
        folder = self._of(chat)
        folder.mkdir(parents=True, exist_ok=True)
        clean = UNSAFE.sub("_", name.replace("\\", "/").rsplit("/", 1)[-1]).strip(" .")[:120] or "file"
        target = self._free(folder, clean)
        with target.open("wb") as file:
            for left in range(length, 0, -PIECE):
                file.write(source.read(min(PIECE, left)))
        return target.name

    def paths(self, chat: str, names: list) -> list[Path]:
        """Only files this chat really holds: a name from the request never becomes a path of its own."""
        folder = self._of(chat) if names else self._folder
        held = {file.name: file for file in folder.iterdir()} if names and folder.is_dir() else {}
        return [held[name] for name in names[:MAX_FILES] if name in held]

    def mention(self, chat: str, names: list) -> str:
        """What the agent is told before the message. Empty without files."""
        paths = self.paths(chat, names)
        listed = "\n".join(f"- {path}" for path in paths)
        return MENTION.format(hint=f"{self._hint}\n" if self._hint else "", paths=listed) if paths else ""

    def clear(self, chat: str) -> None:
        if CHAT.fullmatch(chat):
            shutil.rmtree(self._folder / chat, ignore_errors=True)

    def clear_all(self) -> None:
        shutil.rmtree(self._folder, ignore_errors=True)
