"""What every app of a root shares: the knowledge base. It lies in the root, and the working directory of
each app holds a link to it, so an app finds it in its own folder. The app's agent reads how to use it in
AGENTS.md of the root (agents_file.py), which reaches every agent that works in a folder of the root."""
from __future__ import annotations

import os
from pathlib import Path

from root import Mount, Root

FOLDER = "wissensbasis"

def folder(root: Root) -> Path:
    return root.folder / FOLDER


def link_of(root: Root, mount: Mount) -> Path:
    return root.workdir_of(mount) / FOLDER


def reaches(root: Root, mount: Mount) -> bool:
    """Whether the app finds the knowledge base in its own folder."""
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
        return f"{link} is there already and is not the link to the knowledge base"
    try:
        workdir.mkdir(parents=True, exist_ok=True)
        link.symlink_to(_target(root, workdir), target_is_directory=True)
    except OSError as error:
        return f"{link} could not be made ({error})"
    return ""


def linked(root: Root) -> list[str]:
    """Makes the folder of the knowledge base and the link to it in every app's folder, where they are missing.
    Returns what could not be linked."""
    folder(root).mkdir(parents=True, exist_ok=True)
    return [problem for problem in (_link(root, mount) for mount in root.mounts()) if problem]


def unlinked(root: Root, mount: Mount) -> None:
    """Takes the link out of an app's folder. Only the link: the knowledge base stays."""
    link = link_of(root, mount)
    if link.is_symlink() and reaches(root, mount):
        link.unlink()


def outside(root: Root) -> list[Mount]:
    """The apps that work outside the root, hooked in by an older aios: their agents read nothing of the workspace."""
    return [mount for mount in root.mounts() if not root.workdir_of(mount).is_relative_to(root.folder.resolve())]


def open_lines(root: Root) -> list[str]:
    """What keeps an app from the knowledge base."""
    if not folder(root).is_dir():
        return [f"The folder {folder(root)} is missing: run 'link'"]
    apart = [f"The app '{mount.name}' works outside the workspace, in {root.workdir_of(mount)}: its agent does not read "
             "AGENTS.md of the workspace. Move its folder into the workspace." for mount in outside(root)]
    return apart + [f"The app '{mount.name}' has no link to the knowledge base in {root.workdir_of(mount)}: run 'link'"
                    for mount in root.mounts() if not reaches(root, mount)]
