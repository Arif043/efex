"""What every app of a root shares: the context. It lies in the root, `context/`, and holds two folders: the
notes (`notes/`, Markdown, kept as Git versions) and files (`files/`, any document, kept without versions). The
working directory of each app holds a link to `context/`, so an app finds both in its own folder. The app's agent
reads how to use it in AGENTS.md of the root (agents_file.py), which reaches every agent that works in a folder of
the root.

A root made before had only the notes, in `wissensbasis/`; `link` moves them to `context/notes/`."""
from __future__ import annotations

import os
from pathlib import Path

from root import Mount, Root

FOLDER = "context"
NOTES, FILES = "notes", "files"
OLD = "wissensbasis"   # where the notes lay before there was a context, in the root and as the link in every app


def folder(root: Root) -> Path:
    return root.folder / FOLDER


def notes(root: Root) -> Path:
    return folder(root) / NOTES


def files(root: Root) -> Path:
    return folder(root) / FILES


def link_of(root: Root, mount: Mount) -> Path:
    return root.workdir_of(mount) / FOLDER


def reaches(root: Root, mount: Mount) -> bool:
    """Whether the app finds the context in its own folder."""
    return folder(root).is_dir() and link_of(root, mount).resolve() == folder(root).resolve()


def _target(root: Root, workdir: Path) -> str:
    """Where the link leads: relative inside the root, so the root can be moved."""
    inside = workdir.is_relative_to(root.folder.resolve())
    return os.path.relpath(folder(root), workdir) if inside else str(folder(root))


def _link(root: Root, mount: Mount) -> str:
    """Puts the link into the app's folder. Returns why it could not, or ""."""
    workdir, link = root.workdir_of(mount), link_of(root, mount)
    if reaches(root, mount):  # linked already, or the app works in the root itself
        return ""
    if link.is_symlink() and not link.exists():  # a link that leads nowhere any more, e.g. after the root moved
        link.unlink()
    if link.is_symlink() or link.exists():
        return f"{link} is there already and is not the link to the context"
    try:
        workdir.mkdir(parents=True, exist_ok=True)
        link.symlink_to(_target(root, workdir), target_is_directory=True)
    except OSError as error:
        return f"{link} could not be made ({error})"
    return ""


def moved(root: Root) -> bool:
    """A root of an older efex: its notes, with their past, go to context/notes, and the old links in the apps'
    folders go. An empty context/notes made in between gives way. Notes on both sides are left as they are, and
    the check names it. Returns whether the notes were moved now."""
    old, target = root.folder / OLD, notes(root)
    if not old.is_dir() or old.is_symlink():
        return False
    if target.is_dir() and not any(target.iterdir()):
        target.rmdir()
    if target.exists():
        return False
    folder(root).mkdir(parents=True, exist_ok=True)
    old.rename(target)
    for mount in root.mounts():
        link = root.workdir_of(mount) / OLD
        if link.is_symlink() and not link.exists():
            link.unlink()
    return True


def linked(root: Root) -> list[str]:
    """Makes the context with its two folders and the link to it in every app's folder, where they are missing.
    Returns what could not be linked."""
    moved(root)
    for made in (notes(root), files(root)):
        made.mkdir(parents=True, exist_ok=True)
    return [problem for problem in (_link(root, mount) for mount in root.mounts()) if problem]


def unlinked(root: Root, mount: Mount) -> None:
    """Takes the link out of an app's folder. Only the link: the context stays."""
    link = link_of(root, mount)
    if link.is_symlink() and reaches(root, mount):
        link.unlink()


def outside(root: Root) -> list[Mount]:
    """The apps that work outside the root, hooked in by an older efex: their agents read nothing of the workspace."""
    return [mount for mount in root.mounts() if not root.workdir_of(mount).is_relative_to(root.folder.resolve())]


def open_lines(root: Root) -> list[str]:
    """What keeps an app from the context."""
    if (root.folder / OLD).is_dir() and not (root.folder / OLD).is_symlink():
        return [f"Notes lie in {root.folder / OLD}, as an older efex kept them, and in {notes(root)}: put them together in {notes(root)} "
                f"and remove {root.folder / OLD}"]
    missing = [place for place in (notes(root), files(root)) if not place.is_dir()]
    if missing:
        return [f"The folder {place} is missing: run 'link'" for place in missing]
    apart = [f"The app '{mount.name}' works outside the workspace, in {root.workdir_of(mount)}: its agent does not read "
             "AGENTS.md of the workspace. Move its folder into the workspace." for mount in outside(root)]
    return apart + [f"The app '{mount.name}' has no link to the context in {root.workdir_of(mount)}: run 'link'"
                    for mount in root.mounts() if not reaches(root, mount)]
