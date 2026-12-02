"""Webhooks: addresses of an app anybody outside may call, e.g. a messenger that hands over a new message.

An app names them in its contract, each with the command that answers:

    "webhooks": {"telegram/{account}": ["webhook", "telegram", "{account}"]}

The host serves <app>/hooks/telegram/<account> without a sign-in, for GET and POST. It calls the command with

    {"method": "POST", "path": "telegram/main", "values": {"account": "main"}, "headers": {…}, "query": {…}, "body": "…"}

on standard input and sends back what it prints: {"status": 200, "body": …}, a text or anything JSON holds;
nothing printed is a plain 200 (sdk/aioskit/webhook.py reads the one and prints the other). Whether a call is
genuine only the app can tell: every service signs in its own way, so headers and body reach it unchanged. The
host sets the limits: how large a call is and how many come in a minute. Afterwards the app is looked at, so what
the call brought goes on at once."""
from __future__ import annotations

import json
import threading
import time
from dataclasses import dataclass

from .contract import HostError
from .routes import among, fill

MAX_BODY = 1_000_000
MAX_A_MINUTE = 120
BROKEN = (HostError, ValueError, OSError, TypeError)


@dataclass(frozen=True)
class Reply:
    status: int
    body: object = ""


class Hooks:
    def __init__(self, clock=time.time) -> None:
        self._clock, self._lock, self._came = clock, threading.Lock(), {}  # (app, address) -> when its calls of this minute came

    def _room(self, key: tuple) -> bool:
        """Whether this webhook may still be called in this minute."""
        with self._lock:
            came = [at for at in self._came.get(key, []) if at > self._clock() - 60]
            self._came[key] = [*came, self._clock()][-MAX_A_MINUTE:]
            return len(came) < MAX_A_MINUTE

    def answer(self, host, mount, call: dict, body: bytes) -> Reply:
        """The reply to one call. call: method, path, headers, query."""
        found = among(mount.app.webhooks, "hook", call["path"])
        if found is None:
            return Reply(404)
        route, values = found
        if len(body) > MAX_BODY:
            return Reply(413)
        if not self._room((mount.name, route.pattern)):
            host.note(mount.name, "warning", "webhook", f"{route.pattern}: more than {MAX_A_MINUTE} calls in a minute, the rest is refused")
            return Reply(429)
        try:
            asked = json.dumps({**call, "values": values, "body": body.decode("utf-8")})
            return self._said(mount.cli.call(fill(route.args, values), asked))
        except BROKEN as error:
            host.note(mount.name, "error", "webhook", f"{call['path']}: {error}")
            return Reply(400 if isinstance(error, UnicodeDecodeError) else 500)

    def _said(self, done) -> Reply:
        """What the command answered. One that broke, or printed something else, is an error of the app."""
        if done.returncode != 0:
            raise HostError(done.stderr.strip() or done.stdout.strip() or "The command failed.")
        said = json.loads(done.stdout) if done.stdout.strip() else {}
        status = said.get("status", 200)
        if not isinstance(status, int) or not 200 <= status <= 599:
            raise HostError(f"The command answered with the status {status!r}")
        return Reply(status, said.get("body", ""))
