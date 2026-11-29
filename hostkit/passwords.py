"""Passwords as they are kept: never the password, only a slow hash of it with its own salt (scrypt, from
the standard library). The cost stands in every stored hash, so it can be raised later without a reset."""
from __future__ import annotations

import functools
import hashlib
import hmac
import secrets

from .contract import HostError

MIN_LENGTH = 12
MAX_LENGTH = 256
COST, BLOCK, PARALLEL = 2**16, 8, 1
MEMORY = 128 * 1024 * 1024


def _slow(password: str, salt: bytes, cost: int, block: int, parallel: int) -> bytes:
    return hashlib.scrypt(password.encode("utf-8"), salt=salt, n=cost, r=block, p=parallel, maxmem=MEMORY, dklen=32)


def stored(password: str) -> str:
    """What is kept for a new password. Refuses one that is too short to hold."""
    if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
        raise HostError(f"A password has {MIN_LENGTH} to {MAX_LENGTH} characters")
    salt = secrets.token_bytes(16)
    return f"scrypt${COST}${BLOCK}${PARALLEL}${salt.hex()}${_slow(password, salt, COST, BLOCK, PARALLEL).hex()}"


def fits(password: str, kept: str) -> bool:
    """Whether the password is the one this hash was made from. Takes the same time for a wrong one."""
    try:
        _, cost, block, parallel, salt, wanted = kept.split("$")
        found = _slow(password[:MAX_LENGTH], bytes.fromhex(salt), int(cost), int(block), int(parallel))
    except ValueError:
        return False
    return hmac.compare_digest(found, bytes.fromhex(wanted))


@functools.lru_cache(maxsize=1)
def nobody() -> str:
    """A hash to check for a name that does not exist, so that answer takes as long as any other."""
    return stored("x" * MIN_LENGTH)
