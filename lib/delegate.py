"""'ask': hand a task to the main agent of one app and give back its answer.

The agent of the root never works inside an app. It asks, the app's own agent does the work under the
app's own rules and check. Inside a running host the task goes through that host, so it also works
from an agent whose commands may not start programs of their own; otherwise the agent is started here."""
from __future__ import annotations

import json
import os
import sys
import tempfile
import urllib.request
import uuid
from dataclasses import asdict
from pathlib import Path
from typing import Iterator

from hostkit import mounted

from apps import contract
from desk import Desk, Inbox
from root import Root, RootError

TIMEOUT_SECONDS = 900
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


def _through_host(inbox: Inbox, url: str, token: str, name: str, task: str, agent: str) -> Iterator[dict]:
    """The app's chat of the running host."""
    api, chat = f"{url}/apps/{name}/api", f"ask-{uuid.uuid4().hex[:12]}"
    tell = lambda: _post(f"{url}/api/changed", token, {}).close()  # noqa: E731
    try:
        with _post(f"{api}/chat", token, {"agent": agent, "message": task, "chat": chat}) as stream:
            for line in stream:
                if not line.startswith(b"data: "):
                    continue
                event = json.loads(line[6:])
                if event["kind"] == "ask":
                    event["allowed"] = permitted(inbox, name, event["text"], tell)
                    _post(f"{api}/chat/answer", token, {"chat": chat, "id": event["id"], "allow": event["allowed"]}).close()
                yield event
    finally:
        _post(f"{api}/chat/end", token, {"chat": chat}).close()


def _here(inbox: Inbox, root: Root, name: str, task: str, agent: str) -> Iterator[dict]:
    mount = root.mount(name)
    with tempfile.TemporaryDirectory(prefix="aios-ask-") as files:
        app = mounted(root.skill_of(mount), root.workdir_of(mount), Path(files))
        try:
            for event in app.chat.stream(agent, task):
                allowed = event.kind == "ask" and permitted(inbox, name, event.text)
                if event.kind == "ask":
                    app.chat.answer("", event.id, allowed)
                yield {**asdict(event), "allowed": allowed}
        finally:
            app.chat.close()


def report(events: Iterator[dict], out=sys.stdout, progress=sys.stderr) -> int:
    """The answer on stdout, what the agent did on stderr. 0 if it answered."""
    said, failed = [], False
    for event in events:
        kind, text = event["kind"], event.get("text", "")
        if kind == "text":
            said.append(text)
        elif kind == "tool":
            print(f"· {text}", file=progress, flush=True)
        elif kind == "ask" and not event.get("allowed"):
            said.append(f"\n[Not done, the user did not allow it in the inbox: {text}]\n")
        elif kind == "gate":
            print("· check after the answer: " + ("still open" if event.get("id") == "open" else "open work, one more round"), file=progress)
            said.append(f"\n[The app's check still reports open work:\n{text}]\n" if event.get("id") == "open" else "")
        elif kind == "error":
            failed = True
            print(f"Error: {text}", file=progress)
    answer = "".join(said).strip()
    print(answer or "(the agent gave no answer)", file=out)
    return 1 if failed and not answer else 0


def ask(root: Root, args) -> None:
    contract(root, root.mount(args.app))  # an unknown app or a broken contract is named before any agent starts
    if not args.task.strip():
        raise RootError("The task is empty")
    url, token = os.environ.get("HOST_URL"), os.environ.get("HOST_TOKEN")
    inbox = Inbox(Desk(root.folder))
    events = _through_host(inbox, url, token, args.app, args.task, args.agent) if url and token \
        else _here(inbox, root, args.app, args.task, args.agent)
    sys.exit(report(events))
