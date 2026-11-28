"""What a mounted app answers under <prefix>/api/: the routes of its contract, commands of its pages,
its chat and the files of that chat."""
from __future__ import annotations

from pathlib import Path

from . import files
from .contract import HostError
from .routes import filled, find


def get(handler, mount, path: str, query: dict) -> None:
    if path == "chat/info":
        return handler.json({"agents": mount.chat.agents(), "speech": handler.host.speech.available(),
                             "app": {"name": mount.app.name, "title": mount.app.title, **mount.app.extra}})
    _contract(handler, mount, "get", path, {name: values[0] for name, values in query.items()})


def _contract(handler, mount, method: str, path: str, values: dict) -> None:
    found = find(mount.app, method, path)
    if found is None:
        return handler.json({"error": "Unknown path"}, 404)
    route, from_path = found
    data = mount.cli.json(filled(route, {**values, **from_path}))
    if route.kind == "file":
        return files.hand_back(handler, Path(str(data.get("path", ""))))
    handler.json(data)


def _chat(handler, mount) -> None:
    body = handler.body()
    agent, message, chat, model = (str(body.get(name, "")) for name in ("agent", "message", "chat", "model"))
    named = body.get("files") if isinstance(body.get("files"), list) else []
    message = mount.attachments.mention(chat, named) + message if message.strip() else message
    handler.stream(mount.chat.stream(agent, message, chat[:64], model))
    handler.host.wake(mount)  # the agent may have changed something


def _ran(handler, mount) -> None:
    handler.json(mount.cli.page_command(handler.body()))
    handler.host.wake(mount)


def _answer(handler, mount) -> None:
    body = handler.body()
    known = mount.chat.answer(str(body.get("chat", "")), str(body.get("id", "")), body.get("allow") is True)
    handler.json({"answered": known})


def _end(handler, mount) -> None:
    chat = str(handler.body().get("chat", ""))
    mount.attachments.clear(chat)
    handler.json({"ended": mount.chat.end(chat)})


FIXED = {
    "run": lambda handler, mount: _ran(handler, mount),
    "chat": _chat, "chat/answer": _answer, "chat/end": _end,
    "chat/stop": lambda handler, mount: handler.json({"stopped": mount.chat.stop(str(handler.body().get("chat", "")))}),
    "chat/attach": files.attach, "chat/memo": files.memo, "chat/file": files.attached,
}


def post(handler, mount, path: str) -> None:
    if path in FIXED:
        return FIXED[path](handler, mount)
    body = handler.body()
    if not all(isinstance(value, (str, int, float)) for value in body.values()):
        raise HostError("Values of a request must be plain")
    _contract(handler, mount, "post", path, body)
