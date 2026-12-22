"""'web': one host for the root and every app in it. The root's own pages lie at /, each app below /apps/<name>/.
'users': who may sign in to it."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from host import serve
from host import team

import commands
import onboarding
import push_commands
import spotlight
import vault_commands
from chats import Chats
from desk import Desk, Inbox, StoredCursors
from receiver import Receiver
from root import MARKERS, Root, RootError
from watch import Watch, seen

HOME = Path(__file__).resolve().parent.parent  # the folder of efex: its own pages and contract
ACCOUNTS = "accounts.sqlite"  # in the root's folder: hashes of passwords and of session keys, nothing readable


def _named(root: Root, own: dict) -> dict:
    """The apps the host serves now: the root's own pages and every app of the root. Asked again while the host
    runs, so an app that is added or cloned is there without a new start."""
    try:
        mounts = root.mounts()
    except RootError:  # the file is being written, or broken: the root's own pages still answer
        mounts = []
    named = dict(own)
    for mount in mounts:
        try:
            named[f"apps/{mount.name}"] = (root.skill_of(mount), root.workdir_of(mount), MARKERS)
        except RootError:  # a skill outside the root is not served
            continue
    return named


def _received(root: Root, desk: Desk, host) -> Receiver:
    """What listens while the host runs: the receiver of the apps' events, and the watch for calls and the inbox."""
    Watch(lambda: seen(desk), lambda: host.changed(host.mounts[""])).start()
    return Receiver(root, desk, host)


def _keyed(root: Root) -> None:
    """The key a device subscribes to pushes with is there before the first page asks for it."""
    try:
        push_commands.prepared(root)
    except RootError as missing:  # no vault here: calls ring in the open pages only
        print(f"Pushes are off: {missing}")


def serve_root(root: Root, args) -> None:
    apps = {"": (HOME, root.folder, MARKERS)}
    listen = team.listen_of(args, root.folder / ACCOUNTS)
    title = f"efex for {root.folder}"
    if not root.exists():  # nothing to receive yet: the page only offers to create the root
        return serve(apps, listen, title, open_browser=args.open)
    commands.hosted(root)  # the agents are told the command line this host lets them run
    commands.refresh(root)  # what efex keeps in the root is as this version of efex writes it
    desk = Desk(root.folder)
    Inbox(desk).orphaned()  # a permission an agent of the last host asked for: that agent is gone
    _keyed(root)
    serve(lambda: _named(root, apps), listen, title, open_browser=args.open,
          subscriber=lambda host: _received(root, desk, host), cursors=StoredCursors(desk), keeper=Chats(desk), told=told(root),
          finder=lambda words, language: spotlight.found(root, words, language), secrets=vault_commands.kept(root),
          first="/_setup" if onboarding.is_open(root) else "/")


def start(root: Root, args) -> None:
    """The one command to begin with, and the one to come back with: a root is made if there is none, then its
    dashboard opens. Who may sign in, the name and the business are asked there."""
    if not root.exists():
        commands.init(root, argparse.Namespace(title=""))
    serve_root(root, args)


def told(root: Root) -> dict:
    """What every app is handed when it comes in, beside what the host gives: {notes}, the command that resolves
    the [[links]] of a text to the notes of the context (note-resolve), as a JSON list of its parts. The app
    runs it with the text on its input; it imports nothing of efex."""
    return {"notes": json.dumps([sys.executable or "python3", str(HOME / "scripts" / "efex.py"), "--root", str(root.folder), "note-resolve"])}


def users(root: Root, args) -> None:
    team.users(root.folder / ACCOUNTS, args.action, args.name, args.admin)
