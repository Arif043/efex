"""Who may call the API of a host: people who signed in with an account, and the host's own agents, which
come with the key of this start. The server asks, it does not decide itself."""
from __future__ import annotations

import hmac
import ipaddress
import socket
import time
from dataclasses import dataclass
from http.cookies import CookieError, SimpleCookie
from pathlib import Path
from typing import Mapping
from urllib.parse import urlparse

from .accounts import SESSION_SECONDS, Accounts

LOCAL = ("127.0.0.1", "localhost")
AGENT = "agent"  # a call with the key: an agent of this host


def host_name(headers: Mapping) -> str:
    given = (headers.get("host") or "").lower()
    if given.startswith("["):  # an IPv6 address, with or without a port
        return given[1:given.find("]")] if "]" in given else ""
    return given.rsplit(":", 1)[0]


RESOLVER = Path("/etc/resolv.conf")
_names: dict = {}


def search_domains(resolver: Path = RESOLVER) -> list[str]:
    """The domains this computer's own networks name it in (search and domain in resolv.conf): a VPN such as
    Tailscale (<tailnet>.ts.net) or the router of the LAN (fritz.box)."""
    try:
        lines = resolver.read_text(errors="replace").splitlines()
    except OSError:
        return []
    return [domain.lower().strip(".") for line in lines if line.split()[:1] in (["search"], ["domain"])
            for domain in line.split()[1:] if domain.strip(".")]


def computer_names(now: float | None = None) -> tuple:
    """The names of this computer in its networks, looked up again after a minute: a VPN may come up later."""
    now = time.monotonic() if now is None else now
    if not _names or now - _names["at"] > 60:
        computer = socket.gethostname().lower().removesuffix(".local")
        _names.update(at=now, names=(computer, *(f"{computer}.{domain}" for domain in ("local", *search_domains()))))
    return _names["names"]


def of_this_computer(name: str) -> bool:
    """A name a host that listens in the whole network is reached by: an address, which no other site can take
    over through its DNS, or the name of this computer, alone, with .local as the network announces it, or in a
    domain of its own networks."""
    try:
        ipaddress.ip_address(name)
        return True
    except ValueError:
        return bool(name) and name in computer_names()


def _has_key(headers: Mapping, key: str) -> bool:
    given = headers.get("x-host-token") or ""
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
class Cookies:
    """Which cookie a call keeps its session in: under a public name, which a proxy that does TLS passes on, the
    secure one; under every other name of the host (this computer, an address in the network) the plain one."""
    public: tuple = ()  # the public names, in lower case

    def of(self, headers: Mapping) -> SessionCookie:
        return SessionCookie(secure=host_name(headers) in self.public)


@dataclass(frozen=True)
class SessionAccess(Access):
    """Signed-in accounts under the names this host is reached by. Its own agents still come with the key."""
    accounts: Accounts
    cookies: Cookies
    names: tuple        # the names of this host
    key: str
    network: bool = False  # it listens in the whole network: also reached by an address or the computer's name

    def known(self, name: str) -> bool:
        return name in self.names or (self.network and of_this_computer(name))

    def who(self, headers: Mapping, method: str) -> str | None:
        if _has_key(headers, self.key):
            return AGENT
        if not self.known(host_name(headers)) or (method != "GET" and not same_origin(headers)):
            return None
        return self.accounts.who(self.cookies.of(headers).key(headers))
