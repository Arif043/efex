"""The devices that ring when the agent calls, also while the workspace is closed on them: each browser that
subscribed to pushes leaves the address of its push service and its keys. The host sends to that address
itself; no server of its own is needed.

A push goes only to the push services of the browsers (Google, Apple, Mozilla, Microsoft): the host never posts
to an address somebody typed in."""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Callable
from urllib.parse import urlsplit

from desk import Desk, now
from push_crypto import KeyPair, sealed, unb64, vapid
from root import RootError

SERVICES = ("fcm.googleapis.com", ".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com")
GONE = (404, 410)  # the browser gave the subscription up: the device is taken out


def _of_a_service(endpoint: str) -> bool:
    address = urlsplit(endpoint)
    host = address.hostname or ""
    return address.scheme == "https" and any(host == known.lstrip(".") or host.endswith(known) for known in SERVICES)


@dataclass(frozen=True)
class Device:
    endpoint: str
    p256dh: str
    auth: str
    label: str = "Browser"

    def __post_init__(self) -> None:
        if not _of_a_service(self.endpoint):
            raise RootError("Not the address of a browser's push service")
        try:
            if len(unb64(self.p256dh)) != 65 or len(unb64(self.auth)) != 16:
                raise ValueError
        except ValueError:
            raise RootError("The keys of the subscription have the wrong form") from None


class Devices:
    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def add(self, device: Device) -> None:
        """A device that comes again (a new page load, a new key) replaces what was kept of it."""
        self._desk.run("insert or replace into devices values (?, ?, ?, ?, ?)", device.endpoint, device.p256dh, device.auth, device.label, now())

    def remove(self, endpoint: str) -> bool:
        return self._desk.run("delete from devices where endpoint = ?", endpoint) == 1

    def all(self) -> list[Device]:
        return [Device(row["endpoint"], row["p256dh"], row["auth"], row["label"]) for row in self._desk.rows("select * from devices order by added")]


# posts a request and gives the status back: (url, body, headers) -> status
Post = Callable[[str, bytes, dict], int]


def post(url: str, body: bytes, headers: dict) -> int:
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=headers, method="POST"), timeout=10) as answer:
            return answer.status
    except urllib.error.HTTPError as refused:
        return refused.code


@dataclass(frozen=True)
class Push:
    """What a device is told: shown as a notification by the service worker (web/static/sw.js)."""
    message: dict
    topic: str      # a newer push with the same topic replaces one not delivered yet
    ttl: int = 60   # seconds a push service keeps it for a device that is not reachable
    urgency: str = "high"


class Pusher:
    def __init__(self, devices: Devices, keys: KeyPair, subject: str, send: Post = post) -> None:
        self._devices, self._keys, self._subject, self._send = devices, keys, subject, send

    def _headers(self, device: Device, push: Push) -> dict:
        return {"Authorization": vapid(device.endpoint, self._keys, self._subject), "Content-Encoding": "aes128gcm",
                "Content-Type": "application/octet-stream", "TTL": str(push.ttl), "Urgency": push.urgency, "Topic": push.topic}

    def _one(self, device: Device, push: Push) -> int:
        body = sealed(json.dumps(push.message, ensure_ascii=False).encode("utf-8"), device.p256dh, device.auth)
        try:
            return self._send(device.endpoint, body, self._headers(device, push))
        except OSError:
            return 0

    def send(self, push: Push) -> list[str]:
        """Sends to every device. Returns what went wrong, one line per device; a device that is gone is dropped."""
        failed = []
        for device in self._devices.all():
            status = self._one(device, push)
            if status in GONE:
                self._devices.remove(device.endpoint)
            elif not 200 <= status < 300:
                failed.append(f"{device.label}: {status or 'not reached'}")
        return failed
