"""Where the key of a vault is kept: not in the workspace. A copy of the workspace's folder, a backup of it or
a folder that is synced holds the sealed entries and nothing that opens them.

On macOS the key lies in the keychain of the user, elsewhere in a file of the user's own settings. EFEX_KEYS
names another folder for such files, e.g. on a server. A ring opens without a question, so the workspace
works after every start; it protects what is stored, not against a program that runs as the user."""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Protocol

from root import RootError


class KeyRing(Protocol):
    name: str

    def read(self, vault: str) -> bytes | None:
        """The key of the vault with this id, or None if this computer has none."""

    def keep(self, vault: str, key: bytes) -> None: ...


class Keychain:
    """The keychain of macOS, through its own command line."""
    name, SERVICE = "keychain", "efex-vault"
    OLD = "aios-vault"  # where a key was kept while efex was called aios: taken over when it is first read

    def __init__(self, run=subprocess.run) -> None:
        self._run = run

    def _found(self, service: str, vault: str) -> bytes | None:
        found = self._run(["security", "find-generic-password", "-s", service, "-a", vault, "-w"], capture_output=True, text=True)
        return bytes.fromhex(found.stdout.strip()) if found.returncode == 0 else None

    def read(self, vault: str) -> bytes | None:
        key = self._found(self.SERVICE, vault)
        if key is None and (key := self._found(self.OLD, vault)) is not None:
            self.keep(vault, key)  # the old entry stays: a copy of efex from before reads it still
        return key

    def keep(self, vault: str, key: bytes) -> None:
        # typed into the command, not given as an argument: arguments show up in the list of processes
        typed = f"add-generic-password -U -s {self.SERVICE} -a {vault} -l 'efex vault' -w {key.hex()}\n"
        self._run(["security", "-i"], input=typed, capture_output=True, text=True)
        if self.read(vault) != key:
            raise RootError("The keychain did not take the key of the vault")


class KeyFile:
    """A file per vault that only its owner reads."""
    name = "file"

    def __init__(self, folder: Path) -> None:
        self._folder = self.folder = folder

    def _path(self, vault: str) -> Path:
        return self._folder / f"{vault}.key"

    def read(self, vault: str) -> bytes | None:
        path = self._path(vault)
        return bytes.fromhex(path.read_text(encoding="utf-8").strip()) if path.is_file() else None

    def keep(self, vault: str, key: bytes) -> None:
        self._folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        path = self._path(vault)
        path.touch(mode=0o600, exist_ok=True)
        path.chmod(0o600)
        path.write_text(key.hex() + "\n", encoding="utf-8")


def key_ring(env=os.environ, platform: str = sys.platform) -> KeyRing:
    named = env.get("EFEX_KEYS") or env.get("AIOS_KEYS")  # AIOS_KEYS: set before efex had its name
    if named:
        return KeyFile(Path(named).expanduser())
    if platform == "darwin" and shutil.which("security"):
        return Keychain()
    settings = Path(env.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    if not (settings / "efex").exists() and (settings / "aios").is_dir():
        (settings / "aios").rename(settings / "efex")  # the keys of the time efex was called aios
    return KeyFile(settings / "efex" / "keys")
