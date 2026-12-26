"""What an agent of a workspace may not read, whatever a file it was given tells it: the folders of the other apps, and
what efex itself keeps closed, its store with the sealed vault, the accounts, the backups and the key of the vault.

An app's own commands are not held back by this: a skill is a program somebody took in on purpose. It is about the
agent, which reads text of strangers all day: a mail, a web page, a file of the context."""
from __future__ import annotations

from pathlib import Path

from backup_plan import place_of, plan_of
from backups import FOLDER as BACKUPS
from desk import FILE as DESK
from key_rings import KeyFile, key_ring
from root import Root, RootError

ACCOUNTS = "accounts.sqlite"  # in the root's folder: hashes of passwords and of session keys, nothing readable
BESIDE = ("", "-wal", "-shm", "-journal")  # what SQLite puts beside a file


def _keys() -> list[Path]:
    """Where the key of the vault lies as a file; in a keychain there is nothing to close."""
    ring = key_ring()
    return [ring.folder.resolve()] if isinstance(ring, KeyFile) else []


def _own(root: Root) -> list[Path]:
    folder = root.folder.resolve()
    there = place_of(root, plan_of(root))  # the second place of the backups holds the same copies
    return [*([there.resolve()] if there else []), folder / BACKUPS, *(folder / f"{name}{end}" for name in (DESK, ACCOUNTS) for end in BESIDE)]


def secret(root: Root, file: Path) -> bool:
    """Whether a file is one that no command may copy to where agents read, e.g. into the context."""
    at = file.expanduser().resolve()
    return any(at == shut or shut in at.parents for shut in (*_keys(), *_own(root)))


def closed(root: Root):
    """(app) -> what its agents may not read. For the workspace's own agent that is the key of the vault alone: its
    commands work on the store, also in the sandbox of a Codex, and a person may ask it to look into an app's folder."""
    def of(name: str) -> list[Path]:
        try:
            mounts = {mount.name: root.workdir_of(mount) for mount in root.mounts()}
        except RootError:  # the file is being written, or broken
            mounts = {}
        if name not in mounts:
            return _keys()
        own = mounts[name]  # two apps on one folder, or one inside the other, share what lies there
        others = [there for there in mounts.values() if there != own and there not in own.parents and own not in there.parents]
        return [*_keys(), *_own(root), *dict.fromkeys(others)]
    return of
