"""Routes of a contract: an address is matched against a pattern, its values fill the command.

`customers/{id}` matches `customers/c-1a2b3c4d`. In the arguments `{id}` takes that value, `{journal=50}`
a value of the request or 50. A whole argument `{id}` must be a plain word; inside `--text={text}` any
text is allowed, because it cannot become an option of its own."""
from __future__ import annotations

import re

from .cli import positional
from .contract import App, HostError, Route

PLACE = re.compile(r"\{([a-z_]+)(?:=([^}]*))?\}")
MAX_VALUE = 500


def _matched(route: Route, method: str, path: str) -> dict | None:
    if route.method != method:
        return None
    pattern = "/".join("(?P<%s>[^/]+)" % part[1:-1] if part.startswith("{") else re.escape(part)
                       for part in route.pattern.split("/"))
    found = re.fullmatch(pattern, path)
    return found.groupdict() if found else None


def find(app: App, method: str, path: str) -> tuple[Route, dict] | None:
    return among(app.routes, method, path)


def among(routes: tuple, method: str, path: str) -> tuple[Route, dict] | None:
    for route in routes:
        values = _matched(route, method, path.strip("/"))
        if values is not None:
            return route, values
    return None


def _value(name: str, default: str | None, values: dict) -> str:
    value = values.get(name, default)
    if value is None or isinstance(value, (dict, list)):
        raise HostError(f"The request lacks '{name}'")
    return str(value)[:MAX_VALUE]


def filled(route: Route, values: dict) -> list[str]:
    """The arguments of the command for this request."""
    return fill(route.args, values)


def fill(parts: tuple, values: dict) -> list[str]:
    """Command and arguments with their placeholders filled."""
    args = []
    for part in parts:
        whole = PLACE.fullmatch(part)
        if whole:
            args.append(positional(_value(whole[1], whole[2], values)))
        else:
            args.append(PLACE.sub(lambda m: _value(m[1], m[2], values), part))
    return args
