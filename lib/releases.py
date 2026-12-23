"""Whether there is a newer efex. The releases stand on GitHub; efex asks for the newest one only when somebody wants
to know it, sends nothing about the workspace along, and installs nothing: how a newer one comes in stands in README.md."""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.request
from typing import Callable

import version
from root import Root, RootError
from voices import trusting

PAGE = "https://github.com/Arif043/efex/releases"
NEWEST = "https://api.github.com/repos/Arif043/efex/releases/latest"
TAG = re.compile(r"v(\d+)\.(\d+)\.(\d+)")


def _asked() -> str:
    """The tag of the newest release, or nothing as long as none is out."""
    request = urllib.request.Request(NEWEST, headers={"Accept": "application/vnd.github+json", "User-Agent": "efex"})
    try:
        with urllib.request.urlopen(request, timeout=10, context=trusting()) as answer:
            return str(json.loads(answer.read())["tag_name"])
    except urllib.error.HTTPError as refused:
        if refused.code == 404:
            return ""
        raise RootError(f"GitHub did not say which release is the newest (HTTP {refused.code}). Try again later.") from None
    except (OSError, ValueError, KeyError, TypeError):
        raise RootError("GitHub could not be reached. Try again when this computer is online.") from None


def about() -> dict:
    """Which efex this is, without asking anybody."""
    return {"version": version.named()}


def found(ask: Callable[[], str] = _asked) -> dict:
    """The newest release and whether it is newer than this efex. latest is empty as long as none is out."""
    tag = ask()
    if not tag:
        return {"latest": "", "newer": False, "page": PAGE}
    number = TAG.fullmatch(tag)
    if not number:
        raise RootError(f"The newest release has a name that is no version: {tag}")
    newer = tuple(map(int, number.groups())) > tuple(map(int, version.VERSION.split(".")))
    return {"latest": tag[1:], "newer": newer, "page": f"{PAGE}/tag/{tag}"}


def updates(root: Root, args) -> None:
    """Says whether a newer release is out."""
    said = found()
    print(f"This is efex {version.named()}.")
    if said["newer"]:
        print(f"efex {said['latest']} is out: {said['page']}\nHow to install it stands in README.md, \"A newer version\".")
    else:
        print("No newer release is out." if said["latest"] else "No release is out yet.")


GUIDE = {"updates": ("which efex this is and whether a newer release is out; asks GitHub and installs nothing", "updates", updates)}
