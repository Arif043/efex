"""Pushes to the devices of the user: a call rings on a phone whose workspace is closed. The dashboard subscribes a
device (push-add) and takes it out again (push-remove); a call pushes while it rings (call_commands.py).

The key that signs the pushes is made once: its private half lies in the vault, the public half in the root's
settings, where the dashboard reads it to subscribe."""
from __future__ import annotations

import threading
from typing import Callable

from desk import Desk
from push_crypto import KeyPair
from pushes import Device, Devices, Push, Pusher, post
from record import Record
from root import Root, RootError
from vault import EntryName
from vault_commands import opened

SETTING, ENTRY = "push", "web-push"
SUBJECT = "mailto:efex@example.com"  # who sends, as a push service asks for it; a root may name another under "subject"
EVERY = 10  # seconds between two pushes of a call that rings: each one makes the device sound again
send: Callable = post  # how a push leaves this computer; a test puts its own here


def prepared(root: Root) -> KeyPair:
    """The key of the workspace for pushes, made the first time it is asked for."""
    setting, vault = root.setting(SETTING), opened(root)
    if setting.get("public") and vault.has(setting.get("key", "")):
        return KeyPair(vault.get(setting["key"]), setting["public"])
    keys = KeyPair.made()
    vault.put(EntryName(ENTRY), keys.private)
    root.keep(SETTING, {**setting, "key": ENTRY, "public": keys.public})
    return keys


def _pusher(root: Root) -> Pusher | None:
    devices = Devices(Desk(root.folder))
    if not devices.all():
        return None
    return Pusher(devices, prepared(root), root.setting(SETTING).get("subject", SUBJECT), send)


def _noted(root: Root, failed: list[str]) -> None:
    if failed:
        Record(Desk(root.folder)).add("efex", "warning", "push", "A push did not arrive: " + "; ".join(failed))


class Ringing:
    """The pushes of one call: while it rings, one every EVERY seconds; missed, one that says so."""

    def __init__(self, root: Root, number: int, reason: str) -> None:
        self._root, self._number, self._reason = root, number, reason
        try:
            self._pusher = _pusher(root)
        except RootError:  # no vault on this computer: the call rings in the open pages only
            self._pusher = None

    def _sent(self, kind: str, ttl: int) -> None:
        message = {"kind": kind, "call": self._number, "title": self._root.title(), "reason": self._reason}
        _noted(self._root, self._pusher.send(Push(message, f"call-{self._number}", ttl)))

    def beat(self) -> None:
        """Does not hold up the call: a push service may take a while to answer."""
        if self._pusher:
            threading.Thread(target=self._sent, args=("ringing", EVERY * 2), daemon=True).start()

    def missed(self) -> None:
        if self._pusher:
            self._sent("missed", 24 * 3600)


def push_add(root: Root, args) -> None:
    """What the dashboard runs when a device is to ring: the subscription its browser made."""
    device = Device(args.endpoint, args.p256dh, args.auth, args.device or "Browser")
    prepared(root)
    Devices(Desk(root.folder)).add(device)
    print(f"'{args.device or 'Browser'}' rings when the agent calls.")


def push_remove(root: Root, args) -> None:
    Devices(Desk(root.folder)).remove(args.endpoint)
    print("This device does not ring any more.")


def pushes(root: Root, args) -> None:
    found = Devices(Desk(root.folder)).all()
    for device in found:
        print(f"- {device.label}: {device.endpoint.split('/')[2]}")
    print(f"{len(found)} device(s) ring when the agent calls, also with the workspace closed." if found
          else "No device gets pushes. Switch it on in the dashboard: Settings, Calls, \"Ring this device\".")


def view(root: Root) -> dict:
    """The key a browser subscribes with; nothing before the host made it (web.py)."""
    return {"key": root.setting(SETTING).get("public", "")}


def _add_options(p) -> None:
    p.add_argument("--endpoint", required=True, help="the address of the browser's push service")
    p.add_argument("--p256dh", required=True, help="the browser's public key, base64url")
    p.add_argument("--auth", required=True, help="the browser's secret, base64url")
    p.add_argument("--device", default="", help="what the device is called, e.g. iPhone")


def _remove_options(p) -> None:
    p.add_argument("--endpoint", required=True, help="the address of the browser's push service")


GUIDE = {
    "pushes": ("the devices that ring when the agent calls, also while the workspace is closed on them", "pushes", pushes),
    "push-add": ("let a device ring when the agent calls; the dashboard does this", "push-add --endpoint https://fcm.googleapis.com/… --p256dh … --auth …", push_add),
    "push-remove": ("a device rings no more; the dashboard does this", "push-remove --endpoint https://fcm.googleapis.com/…", push_remove),
}
OPTIONS = {"push-add": _add_options, "push-remove": _remove_options}
