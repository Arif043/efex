"""The vault of a workspace: names and their values, for what must not be read by whoever gets hold of the
folder: keys of providers, tokens, passwords.

The root's store (desk.py) keeps every value sealed (AES-256-GCM, bound to its name) and never the key: that lies
with the user of the computer (key_rings.py), under the id this vault was given. The names are no secret. A value is written and used, never shown."""
from __future__ import annotations

import base64
import os
import re
import uuid
from dataclasses import dataclass
from typing import Callable, Protocol

from desk import Desk, now
from key_rings import KeyRing
from root import RootError

NAME = re.compile(r"[a-z0-9][a-z0-9._-]{0,59}")
NEEDS = ("The vault needs the Python package 'cryptography'. Start efex with it: "
         "uv run --with-requirements <efex>/requirements.txt python <efex>/scripts/efex.py …")


@dataclass(frozen=True)
class EntryName:
    text: str

    def __post_init__(self) -> None:
        if not NAME.fullmatch(self.text):
            raise RootError(f"Name '{self.text}' invalid: lower case letters, digits, '.', '-' and '_', e.g. google-ai")


class Cipher(Protocol):
    def sealed(self, name: str, value: str) -> str: ...

    def opened(self, name: str, sealed: str) -> str: ...


class AesGcm:
    """A sealed value fits its name only: an entry put under another name does not open."""

    def __init__(self, key: bytes) -> None:
        try:
            from cryptography.exceptions import InvalidTag
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        except ImportError:
            raise RootError(NEEDS) from None
        self._aead, self._wrong = AESGCM(key), InvalidTag

    def sealed(self, name: str, value: str) -> str:
        nonce = os.urandom(12)
        return base64.b64encode(nonce + self._aead.encrypt(nonce, value.encode("utf-8"), name.encode("utf-8"))).decode("ascii")

    def opened(self, name: str, sealed: str) -> str:
        raw = base64.b64decode(sealed)
        try:
            return self._aead.decrypt(raw[:12], raw[12:], name.encode("utf-8")).decode("utf-8")
        except self._wrong:
            raise RootError(f"The entry '{name}' does not open: it was changed, or the key of this vault is another one") from None


class Vault:
    def __init__(self, desk: Desk, ring: KeyRing, cipher: Callable[[bytes], Cipher] = AesGcm) -> None:
        self._desk, self._ring, self._make = desk, ring, cipher

    def _id(self) -> str:
        """What the key of this vault is kept under. Given once, also if two commands come first at the same time."""
        self._desk.run("insert into vault_ring select ? where not exists (select 1 from vault_ring)", uuid.uuid4().hex)
        return self._desk.rows("select id from vault_ring")[0]["id"]

    def _cipher(self) -> Cipher:
        """With the key of this vault. The first entry makes it; later a missing key is never replaced."""
        vault = self._id()
        key = self._ring.read(vault)
        if key is None and self.entries():
            raise RootError("The key of this vault is not on this computer. Its entries cannot be opened here: remove them and set them again.")
        if key is None:
            key = os.urandom(32)
            self._ring.keep(vault, key)
        return self._make(key)

    def entries(self) -> list[dict]:
        """Name and time of the last change. No key is needed for this."""
        return self._desk.rows("select name, changed from vault order by name")

    def has(self, name: str) -> bool:
        return bool(self._desk.rows("select 1 from vault where name = ?", name))

    def put(self, name: EntryName, value: str) -> None:
        if not value:
            raise RootError("No value given")
        self._desk.run("insert or replace into vault values (?, ?, ?)", name.text, self._cipher().sealed(name.text, value), now())

    def get(self, name: str) -> str:
        """The value, or nothing if there is no such entry."""
        found = self._desk.rows("select sealed from vault where name = ?", name)
        return self._cipher().opened(name, found[0]["sealed"]) if found else ""

    def remove(self, name: str) -> None:
        if not self._desk.run("delete from vault where name = ?", name):
            raise RootError(f"No entry '{name}' in the vault")
