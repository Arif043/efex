"""Where a host listens and who may sign in, and the server that stands there: FastAPI on uvicorn."""
from __future__ import annotations

import errno
import secrets
import socket
from dataclasses import dataclass
from pathlib import Path

from .access import LOCAL, Access, Cookies, SessionAccess
from .accounts import Accounts
from .contract import HostError
from .host import Host

EVERYWHERE = ("0.0.0.0", "::", "")  # every address of this computer: reached from the whole network
NEEDED = ("A host needs FastAPI and uvicorn. Start it in an environment that has them, e.g.\n"
          "  uv run --python 3.14 --with-requirements requirements.txt <the same command>")


@dataclass(frozen=True)
class Listen:
    port: int
    accounts: Path                  # the file of the accounts of the people who may sign in
    bind: str = "0.0.0.0"           # every address of this computer, or the one named, e.g. 127.0.0.1 for this computer alone
    names: tuple = ()               # names the host is reached by from outside, through a proxy that does TLS

    def checked(self) -> "Listen":
        if not self.bind.strip():
            raise HostError("Name the address to listen on, or 0.0.0.0 for the whole network")
        return self

    @property
    def everywhere(self) -> bool:
        return self.bind in EVERYWHERE

    @property
    def local(self) -> str:
        """The address the host's own agents and apps reach it at, on this computer."""
        return "127.0.0.1" if self.everywhere else (f"[{self.bind}]" if ":" in self.bind else self.bind)

    @property
    def cookies(self) -> Cookies:
        return Cookies(tuple(name.lower() for name in self.names))

    @property
    def known(self) -> tuple:
        return (*LOCAL, *(() if self.everywhere else (self.bind,)), *(name.lower() for name in self.names))


def _socket(listen: Listen) -> socket.socket:
    if not listen.everywhere:
        return socket.create_server((listen.bind, listen.port), family=socket.AF_INET6 if ":" in listen.bind else socket.AF_INET)
    if socket.has_dualstack_ipv6():  # IPv4 and IPv6 on one socket
        return socket.create_server(("::", listen.port), family=socket.AF_INET6, dualstack_ipv6=True)
    return socket.create_server(("0.0.0.0", listen.port))


def addresses() -> list[str]:
    """The IPv4 addresses of this computer in its networks, as far as it knows them without asking anyone."""
    found = set()
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
        try:
            probe.connect(("10.255.255.255", 1))  # nothing is sent: it only picks the address of the way out
            found.add(probe.getsockname()[0])
        except OSError:
            pass
    try:
        found.update(info[4][0] for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET))
    except OSError:
        pass
    return sorted(address for address in found if not address.startswith("127."))


class Server:
    def __init__(self, listen: Listen) -> None:
        try:
            import fastapi, uvicorn  # noqa: F401, E401
        except ImportError as error:
            raise HostError(NEEDED) from error
        self._listen, self.accounts = listen, Accounts(listen.accounts)
        try:
            self._socket = _socket(listen)
        except OSError as error:
            if error.errno != errno.EADDRINUSE:
                raise
            raise HostError(f"Something listens on port {listen.port} already, perhaps this workspace as a service. Take another one: --port {listen.port + 1}") from None
        self.first = "" if self.accounts.names() else secrets.token_urlsafe(16)  # for the link that makes the first account
        self.port = self._socket.getsockname()[1]

    def access(self, key: str) -> Access:
        return SessionAccess(self.accounts, self._listen.cookies, self._listen.known, key, self._listen.everywhere)

    def run(self, host: Host) -> None:
        import uvicorn

        from .asgi import asgi_app
        app = asgi_app(host, self.accounts, self._listen.cookies, self.first)
        behind_proxy = bool(self._listen.names)
        config = uvicorn.Config(app, log_level="warning", access_log=False, server_header=False,
                                proxy_headers=behind_proxy, forwarded_allow_ips="127.0.0.1",
                                timeout_graceful_shutdown=3)  # an open stream of changes never ends by itself
        uvicorn.Server(config).run(sockets=[self._socket])  # one process: the agents' conversations live in it
