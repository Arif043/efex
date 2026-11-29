"""A host on a free local port and a caller that signs in, for the tests of the kit and of whatever
builds on it. Importing this needs FastAPI and uvicorn: a test without them skips."""
from __future__ import annotations

import http.client
import json
import socket
import threading
import time
from pathlib import Path

import uvicorn

from .access import SessionAccess, SessionCookie
from .accounts import Accounts
from .asgi import asgi_app
from .host import Host

NAME, PASSWORD = "anna", "a long test phrase"
KEY = "the-key"     # what the host's own agents call with


def test_accounts(folder: Path) -> Accounts:
    """Accounts in the folder, with the one account of the tests."""
    accounts = Accounts(folder / "accounts.sqlite")
    accounts.add(NAME, PASSWORD)
    return accounts


def test_access(accounts: Accounts) -> SessionAccess:
    return SessionAccess(accounts, SessionCookie(False), ("127.0.0.1",), KEY)


class Caller:
    """Calls a host as a browser would: it keeps the session and says which page it comes from."""

    def __init__(self, port: int) -> None:
        self.port, self.cookie, self._open = port, "", []

    def call(self, path, body=None, raw=None, headers=None, origin=True, host=None):
        """Returns (status, text, response). A body or raw bytes make it a POST."""
        data = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        kind = {"Content-Type": "application/json"} if body is not None else {}
        sent = {"Cookie": self.cookie, **kind, **({"Origin": f"http://127.0.0.1:{self.port}"} if origin else {}),
                **({"Host": host} if host else {}), **(headers or {})}
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        self._open.append(connection)
        connection.request("POST" if data is not None else "GET", path, data, sent)
        response = connection.getresponse()
        return response.status, response.read().decode(), response

    def sign_in(self, name: str = NAME, password: str = PASSWORD):
        status, text, response = self.call("/auth/login", {"name": name, "password": password})
        if status == 200:
            self.cookie = response.getheader("Set-Cookie").split(";")[0]
        return status, json.loads(text)

    def listen(self, path: str = "/changes"):
        """An open stream. Returns the response; read it line by line with heard()."""
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        self._open.append(connection)
        connection.request("GET", path, headers={"Cookie": self.cookie})
        return connection.getresponse()

    @staticmethod
    def heard(stream) -> dict:
        """The next news on the stream, past the lines that only keep it open."""
        while True:
            line = stream.fp.readline()
            if line.startswith(b"data: "):
                return json.loads(line[6:])
            if not line:
                raise AssertionError("The stream ended")

    def close(self) -> None:
        for connection in self._open:
            connection.close()


def served(test, host: Host, accounts: Accounts) -> Caller:
    """Serves the host until the test ends. test: a unittest.TestCase, which gets the cleanups."""
    sock = socket.create_server(("127.0.0.1", 0))
    app = asgi_app(host, accounts, SessionCookie(False))
    server = uvicorn.Server(uvicorn.Config(app, log_level="error", access_log=False, server_header=False,
                                           timeout_graceful_shutdown=1))
    thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
    thread.start()
    caller = Caller(sock.getsockname()[1])
    for cleanup in ((thread.join, 5), (setattr, server, "should_exit", True), (caller.close,)):
        test.addCleanup(*cleanup)
    while not server.started:
        time.sleep(0.01)
    return caller
