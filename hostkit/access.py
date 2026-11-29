"""Who may call the API of a host. Two answers to it: the key of this start, for one person on their
own computer, and signed-in accounts, for a team. The servers ask, they do not decide themselves."""
from __future__ import annotations

import hmac
from dataclasses import dataclass
from http.cookies import CookieError, SimpleCookie
from typing import Mapping
from urllib.parse import urlparse

from .accounts import SESSION_SECONDS, Accounts

LOCAL = ("127.0.0.1", "localhost")
AGENT = "agent"  # a call with the key: an agent of this host, or the page of a local start


def host_name(headers: Mapping) -> str:
    return (headers.get("host") or "").rsplit(":", 1)[0].lower()


def _has_key(headers: Mapping, key: str) -> bool:
    given = headers.get("x-host-token") or headers.get("x-crm-token") or ""
    return bool(key) and hmac.compare_digest(given.encode(), key.encode())


def same_origin(headers: Mapping) -> bool:
    """A page of this host sent the call, not a page of someone else in the same browser."""
    origin = urlparse(headers.get("origin") or "")
    return bool(origin.netloc) and origin.netloc.lower() == (headers.get("host") or "").lower()


class Access:
    def who(self, headers: Mapping, method: str) -> str | None:
        """Who calls, or None if the call is not allowed. headers: names in lower case."""
        raise NotImplementedError


@dataclass(frozen=True)
class KeyAccess(Access):
    """The key of this start, and only under a local name: another site in the browser cannot guess it."""
    key: str

    def who(self, headers: Mapping, method: str) -> str | None:
        return AGENT if host_name(headers) in LOCAL and _has_key(headers, self.key) else None


@dataclass(frozen=True)
class SessionCookie:
    """How the browser keeps a session: not readable by scripts, sent only to this site."""
    secure: bool        # only over TLS; the name then ties it to this host alone

    @property
    def name(self) -> str:
        return "__Host-session" if self.secure else "session"

    @property
    def settings(self) -> dict:
        return {"key": self.name, "max_age": SESSION_SECONDS, "httponly": True, "samesite": "strict",
                "secure": self.secure, "path": "/"}

    def key(self, headers: Mapping) -> str:
        try:
            found = SimpleCookie(headers.get("cookie") or "").get(self.name)
        except CookieError:
            return ""
        return found.value if found else ""


@dataclass(frozen=True)
class SessionAccess(Access):
    """Signed-in accounts under the names this host is reached by. Its own agents still come with the key."""
    accounts: Accounts
    cookie: SessionCookie
    names: tuple        # the names of this host
    key: str

    def who(self, headers: Mapping, method: str) -> str | None:
        if _has_key(headers, self.key):
            return AGENT
        if host_name(headers) not in self.names or (method != "GET" and not same_origin(headers)):
            return None
        return self.accounts.who(self.cookie.key(headers))
