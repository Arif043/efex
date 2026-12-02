"""For the command of an app that answers a webhook (the contract's "webhooks"):

    from aioskit import webhook
    call = webhook.request()
    if call.headers.get("x-telegram-bot-api-secret-token") != secret:
        webhook.respond(403)
    else:
        keep(call.json())
        webhook.respond(200, {"ok": True})

Whether a call is genuine only the app can tell: check what the service signs with before anything is kept.
The names of headers are in lower case. Without respond the caller gets a plain 200."""
from __future__ import annotations

import json
import sys
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Call:
    method: str                    # "GET" or "POST"
    path: str                      # below the app's hooks/, e.g. telegram/main
    values: dict = field(default_factory=dict)   # what the placeholders of the address took, e.g. {"account": "main"}
    headers: dict = field(default_factory=dict)
    query: dict = field(default_factory=dict)
    body: str = ""                 # as it came: what a signature was made over

    def json(self):
        return json.loads(self.body or "null")


def request(source=None) -> Call:
    """The call the host hands this command on standard input."""
    told = json.load(source or sys.stdin)
    return Call(told["method"], told["path"], told.get("values") or {}, told.get("headers") or {}, told.get("query") or {}, told.get("body") or "")


def respond(status: int = 200, body="", out=None) -> None:
    """What the caller gets back. body: a text, or anything JSON holds."""
    print(json.dumps({"status": status, "body": body}), file=out or sys.stdout)
