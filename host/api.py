"""What a mounted app answers under <prefix>/api/: the routes of its contract, commands of its pages,
its chat and the files of that chat. Every function takes a request and returns a reply (core.py)."""
from __future__ import annotations

from pathlib import Path

from . import files, shelf, widgets
from .access import AGENT
from .contract import HostError
from .core import NOT_FOUND, Events, Json, Request
from .keeping import named, recorded
from .routes import filled, find


def _contract(host, mount, method: str, path: str, values: dict, admin: bool = False):
    found = find(mount.app, method, path)
    if found is None:
        return NOT_FOUND
    route, from_path = found
    if route.admin and not admin:
        raise HostError("Only an administrator may see this.")
    if route.upload:
        raise HostError("This address takes a file")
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


def _owned(host, mount, request: Request, chat: str) -> str:
    """The name of a chat this account may stop, answer for or take files from: a kept one only if it is its own, or
    one of the workspace that is open to everybody. One that is not kept belongs to whoever knows its name."""
    keeper = _keeper(host, mount)
    if keeper and chat and request.user != AGENT and not keeper.open_to(chat, request.user):
        raise HostError("This chat belongs to another account.")
    return chat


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
    watched = str(body.get("for", "")) if request.user == AGENT else ""  # only an agent works for another chat; an account's chat is its own
    keeper = _keeper(host, mount) if chat and message.strip() and not watched else None
    if keeper and host.answers.running(chat):
        raise HostError("The agent is still answering the previous message")
    if keeper:  # refused before the agent hears anything, if the chat is somebody else's
        keeper.begin(chat, request.user, agent, message, named)
    told = mount.attachments.mention(chat, named) + message if message.strip() else message
    if getattr(host, "spending", None):  # an agent that works for another chat counts for that one
        host.spending.handed(mount.name, chat, watched)
    events = _shown(host, mount, mount.chat.stream(agent, told, chat, model), chat, watched)
    # the agent may have changed something: look for events once its answer is out
    if not keeper:
        return Events(events, lambda: host.wake(mount))
    # a kept chat is answered to the end, with or without its reader (answers.py)
    return Events(host.answers.begin(chat, recorded(keeper, chat, events), lambda: _ended(host, mount, keeper, chat)).read())


def _ended(host, mount, keeper, chat: str) -> None:
    """The answer in a kept chat is out: the app is looked at, and a chat that has no name yet gets one from an
    agent, first of the one that answered it. Its pages hear of the name (chat/list)."""
    host.wake(mount)
    aside, by = getattr(mount.chat, "aside", None), (keeper.memory(chat) or ("", ""))[0]  # asked first: the agent that answered
    if aside and named(keeper, chat, lambda words: aside(words, by)) and hasattr(host, "changed"):
        host.changed(mount)


def _joined(host, mount, request: Request) -> Events:
    """The answer that is coming in a kept chat of this account, from its beginning. None coming: nothing."""
    chat, keeper = str(request.json().get("chat", "")), _keeper(host, mount)
    if not keeper:
        raise HostError("No such chat")
    keeper.turns(chat, request.user)  # somebody else's chat is refused
    answer = host.answers.running(chat)
    return Events(answer.read() if answer else iter(()))


def _chats(host, mount, request: Request) -> Json:
    keeper = _keeper(host, mount)
    chats = keeper.listed(request.user, str(request.query.get("find", ""))[:100]) if keeper else []
    return Json({"chats": [{**chat, **_state(host, chat)} for chat in chats]})


def _state(host, chat: dict) -> dict:
    """How a kept chat stands: an answer is coming ("working"), it stands at a question ("waiting"), or what the
    keeper says of its last answer."""
    answer = host.answers.running(chat["id"])
    state = ("waiting" if answer.waits() else "working") if answer else chat.get("state", "")
    return {"running": bool(answer), "state": state}


def _turns(host, mount, request: Request) -> Json:
    keeper = _keeper(host, mount)
    if not keeper:
        raise HostError("No such chat")
    chat = str(request.query.get("chat", ""))
    return Json({**keeper.turns(chat, request.user), "running": bool(host.answers.running(chat))})


def _removed(host, mount, request: Request) -> Json:
    chat, keeper = str(request.json().get("chat", "")), _keeper(host, mount)
    removed = bool(keeper) and keeper.remove(chat, request.user)
    if removed:
        mount.chat.end(chat)
    return Json({"removed": removed})


def _run(host, mount, request: Request) -> Json:
    asked = request.json()
    done = Json(mount.cli.page_command(asked, request.user))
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
    said = body.get("answers") if isinstance(body.get("answers"), dict) else {}
    answers = {str(question): str(answer) for question, answer in said.items()}  # to questions the agent put
    return Json({"answered": mount.chat.answer(_owned(host, mount, request, str(body.get("chat", ""))), str(body.get("id", "")), body.get("allow") is True, answers)})


def _end(host, mount, request: Request) -> Json:
    chat = _owned(host, mount, request, str(request.json().get("chat", "")))
    mount.attachments.clear(chat)
    return Json({"ended": mount.chat.end(chat)})


def _stop(host, mount, request: Request) -> Json:
    return Json({"stopped": mount.chat.stop(_owned(host, mount, request, str(request.json().get("chat", ""))))})


def _attach(host, mount, request: Request) -> Json:
    _owned(host, mount, request, request.headers.get("x-chat") or "")
    return files.attach(host, mount, request)


def _attached(host, mount, request: Request):
    _owned(host, mount, request, str(request.json().get("chat", "")))
    return files.attached(host, mount, request)


FIXED = {"run": _run, "changed": _changed, "chat": _chat, "chat/answer": _answer, "chat/end": _end, "chat/stop": _stop, "chat/remove": _removed, "chat/join": _joined,
         "chat/attach": _attach, "chat/memo": files.memo, "chat/file": _attached,
         "files/open": shelf.opened, "files/add": shelf.added}


def handle(host, mount, request: Request):
    """The reply to a request under an app's api/."""
    if request.method == "GET":
        own = {"chat/info": _info, "chat/list": _chats, "chat/turns": _turns, "files": shelf.listed}.get(request.path)
        if request.path.startswith("widgets/"):
            own = widgets.shown
        return own(host, mount, request) if own else _contract(host, mount, "get", request.path, request.query, request.admin)
    if request.path in FIXED:
        return FIXED[request.path](host, mount, request)
    found = find(mount.app, "post", request.path)
    if found and found[0].upload:
        if found[0].admin and not request.admin:
            raise HostError("Only an administrator may do this.")
        return shelf.uploaded(host, mount, request, *found)
    body = request.json()
    if not all(isinstance(value, (str, int, float)) for value in body.values()):
        raise HostError("Values of a request must be plain")
    try:
        return _contract(host, mount, "post", request.path, body, request.admin)
    finally:
        host.settled()  # the command may have added an app or taken one out
