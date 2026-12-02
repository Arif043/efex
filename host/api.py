"""What a mounted app answers under <prefix>/api/: the routes of its contract, commands of its pages,
its chat and the files of that chat. Every function takes a request and returns a reply (core.py)."""
from __future__ import annotations

from pathlib import Path

from . import files, shelf
from .contract import HostError
from .core import NOT_FOUND, Events, Json, Request
from .keeping import recorded
from .routes import filled, find


def _contract(host, mount, method: str, path: str, values: dict, admin: bool = False):
    found = find(mount.app, method, path)
    if found is None:
        return NOT_FOUND
    route, from_path = found
    if route.admin and not admin:
        raise HostError("Only an administrator may see this.")
    command = filled(route, {**values, **from_path})
    try:
        data = mount.cli.json(command)
    except (HostError, ValueError) as error:  # the page is told, and so is the record: nobody else would see it
        host.note(mount.name, "error", command[0], str(error))
        raise
    return files.hand_back(Path(str(data.get("path", "")))) if route.kind == "file" else Json(data)


def _info(host, mount, request: Request) -> Json:
    return Json({"agents": mount.chat.agents(), "speech": host.speech.available(), "kept": bool(_keeper(host, mount)),
                 "app": {"name": mount.app.name, "title": mount.app.title, **mount.app.extra}})


def _keeper(host, mount):
    """Who keeps the chats of this app, or None."""
    keeper = getattr(host, "keeper", None)
    return keeper if keeper and keeper.keeps(mount.name) else None


def _shown(host, mount, events, chat: str, to: str):
    """The events of an answer, with what belongs to it: an agent that works for another chat is shown there,
    and a chat whose agent hands work on shows what those agents do."""
    relay = getattr(host, "relay", None)
    if relay and to:
        return relay.passed(to, mount.name, events)
    if relay and chat and mount.app.delegates:
        return relay.merged(chat, events, lambda: mount.chat.stop(chat))
    return events


def _chat(host, mount, request: Request) -> Events:
    body = request.json()
    agent, message, chat, model = (str(body.get(name, "")) for name in ("agent", "message", "chat", "model"))
    chat, named = chat[:64], body.get("files") if isinstance(body.get("files"), list) else []
    keeper = _keeper(host, mount) if chat and message.strip() and not body.get("for") else None
    if keeper:  # refused before the agent hears anything, if the chat is somebody else's
        keeper.begin(chat, request.user, agent, message, named)
    told = mount.attachments.mention(chat, named) + message if message.strip() else message
    events = _shown(host, mount, mount.chat.stream(agent, told, chat, model), chat, str(body.get("for", "")))
    # the agent may have changed something: look for events once its answer is out
    return Events(recorded(keeper, chat, events) if keeper else events, lambda: host.wake(mount))


def _chats(host, mount, request: Request) -> Json:
    keeper = _keeper(host, mount)
    return Json({"chats": keeper.listed(request.user) if keeper else []})


def _turns(host, mount, request: Request) -> Json:
    keeper = _keeper(host, mount)
    if not keeper:
        raise HostError("No such chat")
    return Json(keeper.turns(str(request.query.get("chat", "")), request.user))


def _removed(host, mount, request: Request) -> Json:
    chat, keeper = str(request.json().get("chat", "")), _keeper(host, mount)
    removed = bool(keeper) and keeper.remove(chat, request.user)
    if removed:
        mount.chat.end(chat)
    return Json({"removed": removed})


def _run(host, mount, request: Request) -> Json:
    asked = request.json()
    done = Json(mount.cli.page_command(asked))
    if not done.data["ok"]:  # the page is told, and so is the record
        host.note(mount.name, "error", str(asked.get("command")), done.data["error"] or done.data["output"] or "The command failed.")
    host.settled()  # the command may have added an app or taken one out
    host.wake(mount)
    return done


def _changed(host, mount, request: Request) -> Json:
    """Something of the app changed outside the host, e.g. through its command line: its pages are told."""
    host.settled()
    host.changed(mount)
    return Json({"told": True})


def _answer(host, mount, request: Request) -> Json:
    body = request.json()
    return Json({"answered": mount.chat.answer(str(body.get("chat", "")), str(body.get("id", "")), body.get("allow") is True)})


def _end(host, mount, request: Request) -> Json:
    chat = str(request.json().get("chat", ""))
    mount.attachments.clear(chat)
    return Json({"ended": mount.chat.end(chat)})


def _stop(host, mount, request: Request) -> Json:
    return Json({"stopped": mount.chat.stop(str(request.json().get("chat", "")))})


FIXED = {"run": _run, "changed": _changed, "chat": _chat, "chat/answer": _answer, "chat/end": _end, "chat/stop": _stop, "chat/remove": _removed,
         "chat/attach": files.attach, "chat/memo": files.memo, "chat/file": files.attached,
         "files/open": shelf.opened}


def handle(host, mount, request: Request):
    """The reply to a request under an app's api/."""
    if request.method == "GET":
        own = {"chat/info": _info, "chat/list": _chats, "chat/turns": _turns, "files": shelf.listed}.get(request.path)
        return own(host, mount, request) if own else _contract(host, mount, "get", request.path, request.query, request.admin)
    if request.path in FIXED:
        return FIXED[request.path](host, mount, request)
    body = request.json()
    if not all(isinstance(value, (str, int, float)) for value in body.values()):
        raise HostError("Values of a request must be plain")
    return _contract(host, mount, "post", request.path, body, request.admin)
