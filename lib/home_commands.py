"""The home screen of the dashboard as each person arranged it, one arrangement per kind of device: desktop, tablet
and mobile (by the width of the window). Kept in the root (aios.sqlite, table homes), so every device of a kind
shows the same, and nobody's arrangement is another's. The dashboard reads it with `home <kind>` and writes it with
`home <kind> --set`, the arrangement on stdin; the host names the person as HOST_USER."""
from __future__ import annotations

import json
import os
import sys

from desk import Desk, now
from root import Root, RootError

KINDS = ("desktop", "tablet", "mobile")
MOST = 200_000  # characters an arrangement may take


def _user() -> str:
    return os.environ.get("HOST_USER", "")


def _checked(text: str) -> dict:
    """The arrangement: {"layout": [...], "spots": {...}}, nothing else."""
    if len(text) > MOST:
        raise RootError("The arrangement is too large")
    try:
        given = json.loads(text)
    except ValueError:
        raise RootError("The arrangement is no JSON") from None
    if not isinstance(given, dict) or not isinstance(given.get("layout"), list) or not isinstance(given.get("spots", {}), dict):
        raise RootError('The arrangement must be {"layout": [...], "spots": {...}}')
    return {"layout": given["layout"], "spots": given.get("spots", {})}


def home(root: Root, args) -> None:
    desk = Desk(root.folder)
    if args.set:
        arrangement = _checked(sys.stdin.read())
        desk.run("insert or replace into homes values (?, ?, ?, ?)", _user(), args.kind, json.dumps(arrangement, ensure_ascii=False), now())
        return print(json.dumps({"kind": args.kind, "changed": True}))
    found = desk.rows("select arrangement, changed from homes where user = ? and kind = ?", _user(), args.kind)
    print(json.dumps({**json.loads(found[0]["arrangement"]), "changed": found[0]["changed"]} if found else {}, ensure_ascii=False))


def _options(p) -> None:
    p.add_argument("kind", choices=KINDS, help="the kind of device: desktop, tablet or mobile")
    p.add_argument("--set", action="store_true", help="keep the arrangement read from stdin instead of printing the one kept")


GUIDE = {"home": ("the home screen as the person (HOST_USER) arranged it for a kind of device; the dashboard does this",
                  "home desktop", home)}
OPTIONS = {"home": _options}
