"""Files a host hands out: the pages of an app and the chat of the kit, and how a file is named to a browser."""
from __future__ import annotations

from pathlib import Path

from . import agents

TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
         ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
         ".webmanifest": "application/manifest+json"}  # what lets a browser install the page as an app
KIT = Path(agents.__file__).resolve().parent / "web"  # the chat every app may take in, served below kit/
UI = Path(__file__).resolve().parent / "web" / "ui"      # the design system every app builds from, served below ui/
SHARED = {"kit/": KIT, "ui/": UI}


def shared_file(path: str) -> tuple[bool, Path | None]:
    """Whether the path names a file of the kits, and that file (or None)."""
    for prefix, folder in SHARED.items():
        if path.startswith(prefix):
            return True, static_file(folder, path[len(prefix):])
    return False, None


def static_file(folder: Path, path: str) -> Path | None:
    """The file of a frontend for this path, or None: only inside the folder, only kinds a page needs."""
    file = (folder / (path if path and not path.endswith("/") else f"{path}index.html")).resolve()
    inside = folder.resolve() in file.parents
    return file if inside and file.is_file() and file.suffix in TYPES else None


def entry_page(folder: Path, path: str) -> str | None:
    """The frontend's index.html for an address below it that names no file: the page reads the address itself
    (a place such as _files/<app>/invoices). A base relative to the address leads its own links back to the
    frontend's folder, also when the host is served below a prefix. None without an index.html."""
    index = static_file(folder, "")
    if index is None:
        return None
    base = "../" * path.count("/") or "./"
    return index.read_text(encoding="utf-8").replace("<head>", f'<head>\n  <base href="{base}">', 1)


def content_type(kind: str) -> str:
    """The kind as a header says it: text is UTF-8."""
    text = not kind.startswith(("image/", "audio/", "video/", "application/pdf")) or kind.endswith("xml")
    return f"{kind}; charset=utf-8" if text else kind


class first_bytes:
    """The first bytes of a file, as something to copy from."""
    def __init__(self, source, size: int) -> None:
        self._source, self._left = source, size

    def read(self, wanted: int) -> bytes:
        piece = self._source.read(min(wanted, self._left))
        self._left -= len(piece)
        return piece
