"""What an app holds for some words, for a search over all apps of a host. The app names the command under "search"
in its contract; it prints what it found, the best first, as a widget prints a list:

  {"items": [{"title": "Brandt Ltd", "detail": "customer since 2024", "open": "c/c-1a2b"}]}

"open" is a place in the app, its address after the app's name. A line without one opens the app."""
from __future__ import annotations

from .contract import App, HostError
from .cli import Cli
from .routes import fill
from .widgets import shaped


def found(app: App, cli: Cli, words: str) -> list[dict]:
    """At most as many lines as a widget has, only with the fields it knows. An app without the command finds nothing."""
    if not app.search:
        return []
    try:
        return shaped("list", cli.json(fill(app.search, {"text": words})))["items"]
    except ValueError as error:
        raise HostError(f"'{app.search[0]}' prints no JSON: {error}") from None
