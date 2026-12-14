"""The widgets of an app: small views a home screen shows beside the tiles, as on macOS. The app says what is in
one, the host draws it after a fixed template, so no code of the app runs on the home screen. An app names its
widgets in its contract, each with a command that prints JSON as its template asks:

  number  {"value": 12, "label": "open leads", "detail": "+3 this week", "open": "leads"}
  list    {"items": [{"title": "Call Anna", "detail": "today", "open": "c/c-1a2b"}], "more": 4, "empty": "Nothing due."}

"open" is a place in the app, as its own address after its name: a tap on the widget, or on that line, opens it.
What does not fit the template is left out, so a widget never shows what its app did not mean."""
from __future__ import annotations

from .contract import HostError
from .core import Json, Request
from .routes import fill

MAX_TEXT = 200
MAX_ITEMS = 8


def _text(value) -> str:
    return " ".join(str(value).split())[:MAX_TEXT] if isinstance(value, (str, int, float)) and not isinstance(value, bool) else ""


def _place(value) -> str:
    """A place inside the app: no other host, no way out of the app."""
    place = _text(value)
    return place if place and not place.startswith(("/", "\\")) and "://" not in place and ".." not in place.split("/") else ""


def shaped(template: str, data) -> dict:
    """What a host draws of what the command printed: only the fields its template knows, each as text."""
    if not isinstance(data, dict):
        raise HostError("A widget prints a JSON object")
    if template == "number":
        return {"value": _text(data.get("value")), "label": _text(data.get("label")), "detail": _text(data.get("detail")),
                "open": _place(data.get("open"))}
    given = data.get("items") if isinstance(data.get("items"), list) else []
    items = [item for item in given if isinstance(item, dict) and _text(item.get("title"))][:MAX_ITEMS]
    more = data.get("more")
    return {"items": [{"title": _text(item["title"]), "detail": _text(item.get("detail")), "open": _place(item.get("open"))} for item in items],
            "more": more if isinstance(more, int) and not isinstance(more, bool) and more > 0 else 0,
            "empty": _text(data.get("empty")), "open": _place(data.get("open"))}


def listed(app) -> list[dict]:
    """The widgets an app offers, for a page that lets people choose."""
    return [{"name": widget.name, "title": widget.title, "template": widget.template, "sizes": list(widget.sizes)} for widget in app.widgets]


def shown(host, mount, request: Request) -> Json:
    """GET api/widgets/<name>: what one widget shows now. Its command may take values from the query."""
    name = request.path.removeprefix("widgets/")
    widget = next((widget for widget in mount.app.widgets if widget.name == name), None)
    if widget is None:
        return Json({"error": f"{mount.app.title} has no widget '{name}'"}, 404)
    command = fill(widget.run, request.query)
    try:
        return Json(shaped(widget.template, mount.cli.json(command)))
    except (HostError, ValueError) as error:  # the widget says it could not be read, and so does the record
        host.note(mount.name, "error", command[0], f"The widget '{name}' could not be read: {error}")
        raise HostError(f"The widget '{name}' could not be read") from None
