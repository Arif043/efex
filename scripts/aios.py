#!/usr/bin/env python3
"""aios: compose skills into one workspace. Python standard library only, from Python 3.9.

Root: --root, otherwise $AIOS_DIR, otherwise the current folder.
A call without a command shows the help.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SKILL / "lib"))
sys.path.insert(0, str(SKILL))  # agentkit, hostkit

import commands  # noqa: E402
import delegate  # noqa: E402
import web  # noqa: E402
from hostkit import HostError  # noqa: E402
from root import Root, RootError  # noqa: E402

# command: (summary, example, function)
GUIDE = {
    "init": ("create a root in the folder", 'init --title "Agency Winkler"', commands.init),
    "add": ("hook a skill in as an app", "add ~/.agents/skills/crm customers", commands.add),
    "remove": ("unhook an app; its folder and data stay", "remove crm", commands.remove),
    "context": ("the apps of this root and how to hand them a task", "context", commands.context),
    "ask": ("hand a task to the main agent of an app, prints its answer",
            'ask crm "Note for Reiner Winkler: he called today and wants the offer by Friday."', delegate.ask),
    "check": ("run the check of every app; exit code 1 if anything is open", "check", commands.check),
    "view": ("what a frontend shows, as JSON", "view apps", commands.view),
    "web": ("serve the dashboard with every app in it", "web --port 8400", web.serve_root),
}


def _options(name: str, p: argparse.ArgumentParser) -> None:
    if name == "init":
        p.add_argument("--title", help="name of the workspace, default the folder's name")
    if name == "add":
        p.add_argument("skill", help="folder of the skill; it must hold an app.json")
        p.add_argument("workdir", help="folder the skill works in, relative to the root; created if missing")
        p.add_argument("--name", help="name of the app here, default the name in its app.json")
    if name == "remove":
        p.add_argument("name", help="name of the app, see 'context'")
    if name == "ask":
        p.add_argument("app", help="name of the app, see 'context'")
        p.add_argument("task", help="the task in full sentences, with every name and date it needs")
        p.add_argument("--agent", default="auto", choices=("auto", "claude", "codex"), help="which agent does it (default auto)")
    if name == "view":
        p.add_argument("what", choices=("apps", "check"), help="apps: the root and its apps. check: what is open per app")
    if name == "web":
        p.add_argument("--port", type=int, default=8400, help="default 8400")
        p.add_argument("--open", action="store_true", help="open the browser")


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="aios.py", description="Compose skills into one workspace.",
                                epilog="Every command has its own help with an example: aios.py <command> --help.")
    p.add_argument("--root", type=Path, default=None, help="folder of the root, default $AIOS_DIR, else the current folder")
    sub = p.add_subparsers(dest="command", metavar="<command>")
    for name, (summary, example, fn) in GUIDE.items():
        child = sub.add_parser(name, help=summary, description=summary[:1].upper() + summary[1:] + ".",
                               formatter_class=argparse.RawDescriptionHelpFormatter,
                               epilog=f"example:\n  aios.py {example}\n\nrules: SKILL.md")
        _options(name, child)
        child.set_defaults(fn=fn)
    return p


def main(argv: list[str] | None = None) -> int:
    p = parser()
    args = p.parse_args(sys.argv[1:] if argv is None else argv)
    if not args.command:
        p.print_help()
        return 0
    folder = (args.root or Path(os.environ.get("AIOS_DIR") or Path.cwd())).expanduser().resolve()
    try:
        args.fn(Root(folder), args)
    except (RootError, HostError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
