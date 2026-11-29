"""Files a host hands out: the pages of an app and the chat of the kit, and how a file is named to a browser."""
from __future__ import annotations

from pathlib import Path

import agentkit

TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
         ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
         ".webmanifest": "application/manifest+json"}  # what lets a browser install the page as an app
KIT = Path(agentkit.__file__).resolve().parent / "web"  # the chat every app may take in, served below kit/


def static_file(folder: Path, path: str) -> Path | None:
    """The file of a frontend for this path, or None: only inside the folder, only kinds a page needs."""
    file = (folder / (path if path and not path.endswith("/") else f"{path}index.html")).resolve()
    inside = folder.resolve() in file.parents
    return file if inside and file.is_file() and file.suffix in TYPES else None


def content_type(kind: str) -> str:
    """The kind as a header says it: text is UTF-8."""
    text = not kind.startswith(("image/", "application/pdf")) or kind.endswith("xml")
    return f"{kind}; charset=utf-8" if text else kind


class first_bytes:
    """The first bytes of a file, as something to copy from."""
    def __init__(self, source, size: int) -> None:
        self._source, self._left = source, size

    def read(self, wanted: int) -> bytes:
        piece = self._source.read(min(wanted, self._left))
        self._left -= len(piece)
        return piece
