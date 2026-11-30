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
import inbox_commands  # noqa: E402
import note_options  # noqa: E402
import web  # noqa: E402
from hostkit import HostError  # noqa: E402
from hostkit.team import add_listen_options, add_user_options  # noqa: E402
from root import Root, RootError  # noqa: E402

# command: (summary, example, function)
GUIDE = {
    "init": ("create a root in the folder", 'init --title "Agency Winkler"', commands.init),
    "add": ("hook a skill in as an app", "add ~/.agents/skills/crm customers", commands.add),
    "remove": ("unhook an app; its folder and data stay", "remove crm", commands.remove),
    "link": ("make the knowledge base and the link to it in every app's folder, where they are missing", "link", commands.link),
    "rename": ("give the workspace another name", 'rename --title "Agency Winkler"', commands.rename),
    "context": ("the apps of this root and how to hand them a task", "context", commands.context),
    "ask": ("hand a task to the main agent of an app, prints its answer",
            'ask crm "Note for Reiner Winkler: he called today and wants the offer by Friday."', delegate.ask),
    "check": ("run the check of every app; exit code 1 if anything is open", "check", commands.check),
    "view": ("what a frontend shows, as JSON", "view apps", commands.view),
    "web": ("serve the dashboard with every app in it; people sign in with an account (see users)", "web --port 8400", web.serve_root),
    "users": ("the accounts of the people who may sign in to the dashboard", "users add anna", web.users),
    "inbox": ("what waits for the user: approvals, questions of agents, notices", "inbox", inbox_commands.inbox),
    "answer": ("say yes or no to an item of the inbox", "answer 3 yes", inbox_commands.answer),
    "automations": ("the automations of this root and the events the apps declare", "automations", inbox_commands.automations),
    "automation-add": ("on an event of an app, give the root's agent a task",
                       'automation-add --on crm:deal.won --prompt "{customer} bought {deal}. Plan a thank-you in the CRM in 14 days." --mode confirm',
                       inbox_commands.automation_add),
    "automation-remove": ("remove an automation", "automation-remove thanks", inbox_commands.automation_remove),
    "runs": ("what automations did", "runs --last 10", inbox_commands.runs),
    **note_options.GUIDE,
}


def _init_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--title", help="name of the workspace, default the folder's name")


def _add_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("skill", help="folder of the skill; it must hold an app.json")
    p.add_argument("workdir", help="folder the skill works in, relative to the root; created if missing")
    p.add_argument("--name", help="name of the app here, default the name in its app.json")


def _rename_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--title", required=True, help="the new name")


def _remove_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("name", help="name of the app, see 'context'")


def _ask_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("app", help="name of the app, see 'context'")
    p.add_argument("task", help="the task in full sentences, with every name and date it needs")
    p.add_argument("--talk", help="go on with a conversation: the name 'ask' printed after an earlier answer. The app's "
                                  "agent still knows what was said. Only inside a running host")
    p.add_argument("--agent", default="auto", choices=("auto", "claude", "codex"), help="which agent does it (default auto)")


def _view_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("what", choices=sorted(commands.VIEWS), help="apps: the root and its apps. check: what is open per app. inbox: what waits, automations, runs. "
                                                               "notes, note <id>, graph, search --text: the knowledge base")
    p.add_argument("id", nargs="?", help="note: its id")
    p.add_argument("--text", help="search: the words")


def _answer_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("number", type=int, help="number of the item, see 'inbox'")
    p.add_argument("decision", choices=("yes", "no"))
    p.add_argument("--prompt", help="for an approval: the task the agent gets instead of the prepared one")


def _automation_add_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--name", help="lower case; default a name made from the event. An automation of the same name is replaced")
    p.add_argument("--on", required=True, help="<app>:<event>, see 'automations'")
    p.add_argument("--prompt", required=True, help="the task for the root's agent; {argument} is filled from the event")
    p.add_argument("--when", action="append", help='condition on an argument, e.g. "value>=5000"; may be given several times')
    p.add_argument("--mode", default="confirm", choices=("confirm", "auto"), help="confirm: the user approves each run in the inbox (default). auto: runs at once")
    p.add_argument("--queue", action="store_true",
                   help="an event that arrives while the agent works waits and starts afterwards, one at a time. For work "
                        "that is handed over piece by piece, like cards of a board")
    p.add_argument("--days", help='days it is active, e.g. "mo-fr" or "sa,su"; default every day')
    p.add_argument("--from", help="active from this time of day, HH:MM; needs --to")
    p.add_argument("--to", help='active until this time, HH:MM; "22:00" to "06:00" runs over midnight')


def _automation_remove_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("name", help="name of the automation")


def _runs_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--last", type=int, default=20, help="how many (default 20)")


def _web_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--port", type=int, default=8400, help="default 8400")
    p.add_argument("--open", action="store_true", help="open the browser")
    add_listen_options(p)


def _users_options(p: argparse.ArgumentParser) -> None:
    add_user_options(p)


OPTIONS = {"init": _init_options, "add": _add_options, "rename": _rename_options, "remove": _remove_options, "ask": _ask_options, "view": _view_options, "answer": _answer_options, "automation-add": _automation_add_options, "automation-remove": _automation_remove_options, "runs": _runs_options, "web": _web_options, "users": _users_options, **note_options.OPTIONS}


def _options(name: str, p: argparse.ArgumentParser) -> None:
    """The options of a command; one without any has no entry."""
    OPTIONS.get(name, lambda p: None)(p)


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
