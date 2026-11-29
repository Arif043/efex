"""Where a host listens, and the two servers that can stand there: the standard library's for one person
on their own computer, and uvicorn with FastAPI for a team that signs in."""
from __future__ import annotations

import socket
from dataclasses import dataclass
from http.server import ThreadingHTTPServer
from pathlib import Path

from .access import LOCAL, Access, SessionAccess, SessionCookie
from .accounts import Accounts
from .contract import HostError
from .host import Host
from .server import make_handler

EVERYWHERE = ("0.0.0.0", "::", "")
NEEDED = ("A host for a team needs FastAPI and uvicorn. Start it in an environment that has them, e.g.\n"
          "  uv run --python 3.14 --with-requirements hostkit/requirements.txt <the same command>")


@dataclass(frozen=True)
class Listen:
    port: int
    bind: str = "127.0.0.1"         # an address of this computer; another one than local only with accounts
    accounts: Path | None = None    # the file of the accounts: a team signs in. Without: the key of the start
    names: tuple = ()               # names the host is reached by from outside, through a proxy that does TLS

    def checked(self) -> "Listen":
        if self.bind in EVERYWHERE:
            raise HostError("Name the one address to listen on, e.g. the address of this computer in your VPN")
        if self.accounts is None and (self.bind not in LOCAL or self.names):
            raise HostError("Only a host with accounts (--team) may be reached from other computers")
        return self

    @property
    def cookie(self) -> SessionCookie:
        return SessionCookie(secure=bool(self.names))

    @property
    def known(self) -> tuple:
        return (*LOCAL, self.bind, *(name.lower() for name in self.names))


class StandardServer:
    def __init__(self, listen: Listen) -> None:
        self._handler = make_handler(None)  # the host needs the port, the port needs the server
        self._server = ThreadingHTTPServer((listen.bind, listen.port), self._handler)
        self.port = self._server.server_address[1]

    def access(self, key: str) -> Access | None:
        return None

    def run(self, host: Host) -> None:
        self._handler.host = host
        self._server.serve_forever()


class TeamServer:
    def __init__(self, listen: Listen) -> None:
        try:
            import fastapi, uvicorn  # noqa: F401, E401
        except ImportError as error:
            raise HostError(NEEDED) from error
        self._listen, self._accounts = listen, Accounts(listen.accounts)
        self._socket = socket.create_server((listen.bind, listen.port))
        self.port = self._socket.getsockname()[1]

    def access(self, key: str) -> Access:
        return SessionAccess(self._accounts, self._listen.cookie, self._listen.known, key)

    def run(self, host: Host) -> None:
        import uvicorn

        from .asgi import asgi_app
        app = asgi_app(host, self._accounts, self._listen.cookie)
        behind_proxy = bool(self._listen.names)
        config = uvicorn.Config(app, log_level="warning", access_log=False, server_header=False,
                                proxy_headers=behind_proxy, forwarded_allow_ips="127.0.0.1")
        uvicorn.Server(config).run(sockets=[self._socket])  # one process: the agents' conversations live in it


def server_for(listen: Listen):
    return TeamServer(listen) if listen.accounts else StandardServer(listen)
