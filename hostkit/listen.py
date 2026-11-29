"""Where a host listens and who may sign in, and the server that stands there: FastAPI on uvicorn."""
from __future__ import annotations

import socket
from dataclasses import dataclass
from pathlib import Path

from .access import LOCAL, Access, SessionAccess, SessionCookie
from .accounts import Accounts
from .contract import HostError
from .host import Host

EVERYWHERE = ("0.0.0.0", "::", "")
NEEDED = ("A host needs FastAPI and uvicorn. Start it in an environment that has them, e.g.\n"
          "  uv run --python 3.14 --with-requirements hostkit/requirements.txt <the same command>")


@dataclass(frozen=True)
class Listen:
    port: int
    accounts: Path                  # the file of the accounts of the people who may sign in
    bind: str = "127.0.0.1"         # an address of this computer; another one only inside a network that encrypts itself
    names: tuple = ()               # names the host is reached by from outside, through a proxy that does TLS

    def checked(self) -> "Listen":
        if self.bind in EVERYWHERE:
            raise HostError("Name the one address to listen on, e.g. the address of this computer in your VPN")
        return self

    @property
    def cookie(self) -> SessionCookie:
        return SessionCookie(secure=bool(self.names))

    @property
    def known(self) -> tuple:
        return (*LOCAL, self.bind, *(name.lower() for name in self.names))


class Server:
    def __init__(self, listen: Listen) -> None:
        try:
            import fastapi, uvicorn  # noqa: F401, E401
        except ImportError as error:
            raise HostError(NEEDED) from error
        self._listen, self.accounts = listen, Accounts(listen.accounts)
        self._socket = socket.create_server((listen.bind, listen.port))
        self.port = self._socket.getsockname()[1]

    def access(self, key: str) -> Access:
        return SessionAccess(self.accounts, self._listen.cookie, self._listen.known, key)

    def run(self, host: Host) -> None:
        import uvicorn

        from .asgi import asgi_app
        app = asgi_app(host, self.accounts, self._listen.cookie)
        behind_proxy = bool(self._listen.names)
        config = uvicorn.Config(app, log_level="warning", access_log=False, server_header=False,
                                proxy_headers=behind_proxy, forwarded_allow_ips="127.0.0.1",
                                timeout_graceful_shutdown=3)  # an open stream of changes never ends by itself
        uvicorn.Server(config).run(sockets=[self._socket])  # one process: the agents' conversations live in it
