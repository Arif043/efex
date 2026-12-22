"""Setting a workspace up with the person who will use it: which agent can work here, and what the business is. The
dashboard shows the first (web/static/js/setup.js); for the second the agent of the workspace asks the person in a talk
(references/onboarding.md) and writes it with `business`. Whether that is still to be offered is kept in efex.json
("setup"): a new root is open till the business is written or somebody says it is done."""
from __future__ import annotations

import argparse
import json
import sys

import agents_file
from host.agents import KINDS
from root import Root, RootError

SETTING = "setup"
LONGEST = 20_000  # letters: every agent reads the business at every start


def begun(root: Root) -> None:
    root.keep(SETTING, {"open": True})


def is_open(root: Root) -> bool:
    """A root from before there was a setup has no such setting: whoever uses it is not asked."""
    return bool(root.setting(SETTING).get("open"))


def assistants(kinds=KINDS) -> list[dict]:
    """The agents that could work here and what each still needs. signed_in: None if it cannot say. One that takes
    no turn by itself is named only where it is installed."""
    shown = [kind() for kind in kinds]
    return [{"name": agent.name, "label": agent.label, "logo": agent.logo, "installed": agent.available(), "in_turn": agent.in_turn,
             "signed_in": agent.signed_in() if agent.available() else False, "get": agent.get, "sign_in": agent.sign_in}
            for agent in shown if agent.in_turn or agent.available()]


def view(root: Root) -> dict:
    return {"open": is_open(root), "assistants": assistants(), "business": agents_file.business(root.folder)}


def _standing(one: dict) -> str:
    if not one["installed"]:
        return f"not installed, see {one['get']}"
    return {True: "ready", False: f"not signed in, run: {one['sign_in']}", None: "installed"}[one["signed_in"]]


def setup(root: Root, args) -> None:
    root.title()  # says so if this is no root
    if args.done:
        root.keep(SETTING, {"open": False})
        return print("The setup is done")
    found = view(root)
    for one in found["assistants"]:
        print(f"{one['label']}: {_standing(one)}")
    print("The business: " + ("written" if found["business"] else "nobody has said what it is. The agent of the workspace asks for it, or: business --write < <file>"))


def business(root: Root, args) -> None:
    root.title()
    if not (args.write or args.line):
        return print(agents_file.business(root.folder) or "Nobody has said yet what this business is.")
    text = ("\n".join(args.line) if args.line else sys.stdin.read()).strip()
    if len(text) > LONGEST:
        raise RootError(f"That is {len(text)} characters, more than {LONGEST}. Every agent reads this at every start: keep it short and put the rest into notes.")
    agents_file.tell_business(root.folder, text)
    if text and is_open(root):
        root.keep(SETTING, {"open": False})
    print("The business is written down: every agent here reads it" if text else "The business is empty again")


def _setup_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--done", action="store_true", help="the dashboard no longer offers to set the workspace up")


def _business_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--write", action="store_true", help="replace it with the text of --line or on the standard input. The text is the user's: write what they said")
    p.add_argument("--line", action="append", help="one line of the text, given once per line: --line=\"**What we do:** …\" --line=\"\"")


GUIDE = {
    "setup": ("what a new workspace still needs: an agent that is installed and signed in, and what the business is", "setup", setup),
    "business": ("what every agent here knows about the business: the section 'The business' of AGENTS.md", "business", business),
}
OPTIONS = {"setup": _setup_options, "business": _business_options}
