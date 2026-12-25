"""'ask': hand a task to the main agent of one app and give back its answer.

The agent of the root never works inside an app. It asks, the app's own agent does the work under the
app's own rules and check. Inside a running host the task goes through that host, so it also works
from an agent whose commands may not start programs of their own; otherwise the agent is started here.

Through a host the conversation stays open: the app's agent may answer with a question, and 'ask --talk <id>'
goes on where it stopped, with everything said before still known. The host closes a conversation nobody
went on with after a while."""
from __future__ import annotations

import json
import os
import re
import sys
import tempfile
import urllib.request
import uuid
from dataclasses import asdict
from pathlib import Path
from typing import Iterator

from host import mounted

import vault_commands
from apps import contract
from closed import closed
from desk import Desk, Inbox
from root import MARKERS, Root, RootError

TIMEOUT_SECONDS = 900
TALK = re.compile(r"[a-z0-9]{6,24}")  # the name of a conversation, as 'ask' prints it
PERMISSION_SECONDS = 90  # how long a question waits in the inbox; an agent's shell allows about two minutes


def _post(url: str, token: str, body: dict):
    request = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"),
                                     headers={"X-Host-Token": token, "Content-Type": "application/json"})
    return urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS)


def permitted(inbox: Inbox, name: str, question: str, tell=lambda: None) -> bool:
    """A question of the app's agent goes into the inbox of the root and waits there for the user.
    tell: lets the pages of a running host know that the inbox changed."""
    item = inbox.add("permission", name, f"{name}: may the agent run this?", question)
    tell()
    return inbox.wait(item, PERMISSION_SECONDS) == Inbox.YES


def _through_host(inbox: Inbox, url: str, token: str, name: str, task: str, agent: str, talk: str) -> Iterator[dict]:
    """The app's chat of the running host, in the conversation 'talk'. It is not ended here: whoever asked
    may go on with it."""
    api, chat = f"{url}/apps/{name}/api", f"ask-{talk}"
    tell = lambda: _post(f"{url}/api/changed", token, {}).close()  # noqa: E731
    told = {"agent": agent, "message": task, "chat": chat, "for": os.environ.get("HOST_CHAT", "")}  # for: the chat that watches
    with _post(f"{api}/chat", token, told) as stream:
        for line in stream:
            if not line.startswith(b"data: "):
                continue
            event = json.loads(line[6:])
            if event["kind"] == "ask":
                event["allowed"] = permitted(inbox, name, event["text"], tell)
                _post(f"{api}/chat/answer", token, {"chat": chat, "id": event["id"], "allow": event["allowed"]}).close()
            yield event


def _here(inbox: Inbox, root: Root, name: str, task: str, agent: str) -> Iterator[dict]:
    mount = root.mount(name)
    with tempfile.TemporaryDirectory(prefix="efex-ask-") as files:
        app = mounted(root.skill_of(mount), root.workdir_of(mount), Path(files), name=mount.name, markers=MARKERS,
                      secrets=vault_commands.kept(root), closed=closed(root))
        try:
            for event in app.chat.stream(agent, task):
                allowed = event.kind == "ask" and permitted(inbox, name, event.text)
                if event.kind == "ask":
                    app.chat.answer("", event.id, allowed)
                yield {**asdict(event), "allowed": allowed}
        finally:
            app.chat.close()


def _told(text: str, to) -> bool:
    """Prints a line for whoever reads along. Nobody reading any more, the caller cut the output short or gave
    up waiting, breaks nothing: the app's agent goes on and its work is kept by the app. False if nobody read."""
    try:
        print(text, file=to, flush=True)
    except (BrokenPipeError, ValueError):  # the pipe is closed, or the stream itself
        _quiet(to)
        return False
    return True


def _part(event: dict, progress) -> str:
    """What one event adds to the answer. What the agent did goes beside it, to progress."""
    kind, text = event["kind"], event.get("text", "")
    if kind == "tool":
        _told(f"· {text}", progress)
    if kind == "error":
        _told(f"Error: {text}", progress)
    if kind == "ask" and not event.get("allowed"):
        return f"\n[Not done, the user did not allow it in the inbox: {text}]\n"
    if kind == "gate":
        still = event.get("id") == "open"
        _told("· check after the answer: " + ("still open" if still else "open work, one more round"), progress)
        return f"\n[The app's check still reports open work:\n{text}]\n" if still else ""
    return text if kind == "text" else ""


def report(events: Iterator[dict], out=sys.stdout, progress=sys.stderr, open_talk: str = "") -> int:
    """The answer on stdout, what the agent did on stderr. 0 if it answered.
    open_talk: a last line that says how to go on with the conversation."""
    said, failed = [], False
    for event in events:
        failed = failed or event["kind"] == "error"
        said.append(_part(event, progress))
    answer = "".join(said).strip()
    if _told(answer or "(the agent gave no answer)", out) and open_talk and answer:
        _told(f"\n{open_talk}", out)
    return 1 if failed and not answer else 0


def _quiet(stream) -> None:
    """Nobody reads the answer: what Python would still write when it ends goes nowhere, instead of ending in
    a traceback of its own."""
    try:
        os.dup2(os.open(os.devnull, os.O_WRONLY), stream.fileno())
    except (OSError, ValueError, AttributeError):  # no real file behind it, as in a test
        pass


def _talk(given: str | None, through_host: bool) -> str:
    """The conversation to go on with, or a new one."""
    if given and not through_host:
        raise RootError("A conversation is kept by the running host. Without one every 'ask' stands alone.")
    if given and not TALK.fullmatch(given):
        raise RootError(f"Not the name of a conversation: {given!r}. 'ask' prints it after an answer.")
    return given or uuid.uuid4().hex[:10]


def ask(root: Root, args) -> None:
    contract(root, root.mount(args.app))  # an unknown app or a broken contract is named before any agent starts
    if not args.task.strip():
        raise RootError("The task is empty")
    url, token = os.environ.get("HOST_URL"), os.environ.get("HOST_TOKEN")
    inbox, talk = Inbox(Desk(root.folder)), _talk(args.talk, bool(url and token))
    if not (url and token):
        sys.exit(report(_here(inbox, root, args.app, args.task, args.agent)))
    go_on = (f'[The conversation with {args.app} stays open. If it asked something, or to go on: '
             f'ask {args.app} --talk {talk} "<what you say>". Otherwise do nothing: it closes by itself.]')
    sys.exit(report(_through_host(inbox, url, token, args.app, args.task, args.agent, talk), open_talk=go_on))
