#!/usr/bin/env python3
"""efex: compose skills into one workspace and serve it. From Python 3.9, with the standard library only; the vault alone needs requirements.txt.

Root: --root, otherwise $EFEX_DIR, otherwise the current folder; a person at a terminal is asked where none of them is one.
A call without a command shows the help.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "lib"))
sys.path.insert(0, str(HOME))  # host

import automation_commands  # noqa: E402
import backup_commands  # noqa: E402
import backup_plan  # noqa: E402
import call_commands  # noqa: E402
import clones  # noqa: E402
import commands  # noqa: E402
import delegate  # noqa: E402
import doctor  # noqa: E402
import file_commands  # noqa: E402
import home_commands  # noqa: E402
import inbox_commands  # noqa: E402
import note_options  # noqa: E402
import onboarding  # noqa: E402
import person  # noqa: E402
import push_commands  # noqa: E402
import record_commands  # noqa: E402
import usage  # noqa: E402
import releases  # noqa: E402
import service  # noqa: E402
import skill_making  # noqa: E402
import store_commands  # noqa: E402
import vault_commands  # noqa: E402
import version  # noqa: E402
import voice_commands  # noqa: E402
import web  # noqa: E402
import where  # noqa: E402
from host import HostError  # noqa: E402
from host.agents import KINDS  # noqa: E402
from host.team import add_listen_options, add_user_options  # noqa: E402
from root import Root, RootError  # noqa: E402

# command: (summary, example, function)
GUIDE = {
    "start": ("begin here: open the dashboard of a workspace, and make the workspace if there is none yet", "start", web.start),
    "init": ("create a root in the folder", 'init --title "Agency Winkler"', commands.init),
    "add": ("take a skill into the workspace as an app: a copy of a folder, a ZIP or a Git repository goes to _skills/", "add ~/Downloads/shop.zip orders", commands.add),
    "update": ("a new version of a skill that is here, from a folder, a ZIP or a Git repository; its apps keep their folders", "update https://github.com/someone/shop.git", commands.update),
    "clone": ("a second app of the same skill beside one that is there, with an empty folder of its own",
              'clone shop --title "Shop Wholesale" --purpose "Wholesale customers." --original-purpose "Private customers."', clones.clone),
    "describe": ("what an app is called and what it is for", 'describe shop --purpose "Private customers, no wholesale."', clones.describe),
    "remove": ("unhook an app; its folder and data stay", "remove shop", commands.remove),
    "link": ("make the context (notes and files) and the link to it in every app's folder, where they are missing; moves the notes of an older root", "link", commands.link),
    "rename": ("give the workspace another name", 'rename --title "Agency Winkler"', commands.rename),
    "context": ("the apps of this root and how to hand them a task", "context", commands.context),
    "ask": ("hand a task to the main agent of an app, prints its answer",
            'ask shop "Order 1042 of Reiner Winkler: he called today and wants it delivered by Friday."', delegate.ask),
    "check": ("run the check of every app and the context, or of the one named; exit code 1 if anything is open", "check shop", commands.check),
    "view": ("what a frontend shows, as JSON", "view apps", commands.view),
    "web": ("serve the dashboard with every app in it; people sign in with an account (see users)", "web --port 8400", web.serve_root),
    "service": ("keep the dashboard running as a service of this computer: install, remove or status", "service install --port 8400", service.service),
    "users": ("the accounts of the people who may sign in to the dashboard", "users add anna", web.users),
    "inbox": ("what waits for the user: approvals, questions of agents, notices", "inbox", inbox_commands.inbox),
    "answer": ("say yes or no to an item of the inbox", "answer 3 yes", inbox_commands.answer),
    **onboarding.GUIDE,
    **automation_commands.GUIDE,
    "runs": ("what automations did", "runs --last 10", inbox_commands.runs),
    **call_commands.GUIDE,
    **home_commands.GUIDE,
    **voice_commands.GUIDE,
    **push_commands.GUIDE,
    **vault_commands.GUIDE,
    **store_commands.GUIDE,
    **backup_commands.GUIDE,
    **backup_plan.GUIDE,
    **record_commands.GUIDE,
    **usage.GUIDE,
    **releases.GUIDE,
    **doctor.GUIDE,
    **skill_making.GUIDE,
    **note_options.GUIDE,
    **file_commands.GUIDE,
}


def _init_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--title", help="name of the workspace, default the folder's name")


def _source_options(p: argparse.ArgumentParser, what: str) -> None:
    p.add_argument("source", nargs="?", help=f"{what}: a folder, a .zip file or the address of a Git repository; it must hold an app.json")
    p.add_argument("--from", dest="given", help="the same, as an option")
    p.add_argument("--git", help="the address of a Git repository, and nothing else")
    p.add_argument("--json", action="store_true", help="say what was done as JSON, for a page")


def _add_options(p: argparse.ArgumentParser) -> None:
    _source_options(p, "the skill")
    p.add_argument("--workdir", dest="folder", help="the same as workdir, as an option")
    p.add_argument("workdir", nargs="?", help="folder the app works in, relative to the root; default its name. Created if missing")
    p.add_argument("--name", help="name of the app here, default the name in its app.json")
    p.add_argument("--title", default="", help="what people read on its tile, default the title of the skill")
    p.add_argument("--purpose", default="", help="one sentence: what this app is for, beside others of the same skill")
    p.add_argument("--look", action="store_true", help="add nothing: print as JSON what the skill brings and whether it is here already")


def _update_options(p: argparse.ArgumentParser) -> None:
    _source_options(p, "the new version")


def _clone_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("name", help="the app to clone, see 'context'")
    p.add_argument("--title", required=True, help="what the new app is called; its name and its folder are made from it")
    p.add_argument("--purpose", required=True, help="one sentence: what the new app is for. The agent of the workspace chooses by it")
    p.add_argument("--original-purpose", help="what the app it is cloned from is for from now on; needed unless it says so already")
    p.add_argument("--setup", help="what the skill asks before it makes an empty store, as JSON: '{\"kind\": \"business\"}'")


def _describe_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("name", help="name of the app, see 'context'")
    p.add_argument("--title", help='what people read on its tile; "" is the title of the skill again')
    p.add_argument("--purpose", help="one sentence: what this app is for")


def _rename_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--title", required=True, help="the new name")


def _remove_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("name", help="name of the app, see 'context'")


def _ask_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("app", help="name of the app, see 'context'")
    p.add_argument("task", help="the task in full sentences, with every name and date it needs")
    p.add_argument("--talk", help="go on with a conversation: the name 'ask' printed after an earlier answer. The app's "
                                  "agent still knows what was said. Only inside a running host")
    p.add_argument("--agent", default="auto", choices=("auto", *(kind.name for kind in KINDS)), help="which agent does it (default auto)")


def _view_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("what", choices=sorted(commands.VIEWS), help="apps: the root and its apps. check: what is open per app. inbox: what waits, automations, runs. "
                                                               "notes, note <id>, graph, search --text: the notes of the context. files --folder: its files. voice <call>: a session for a call. vault: its names. store: what the Skill Store offers. backups: the backups. about: which efex this is. updates: the newest release, asked of GitHub. log: the record")
    p.add_argument("id", nargs="?", help="note: its id. voice: the number of the call")
    p.add_argument("--text", help="search: the words. version: the version")
    p.add_argument("--folder", help="files: the folder, from the top down; left out: the top")


def _answer_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("number", type=int, help="number of the item, see 'inbox'")
    p.add_argument("decision", choices=("yes", "no"))
    p.add_argument("--prompt", help="for an approval: the task the agent gets instead of the prepared one")


def _check_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("app", nargs="?", help="only this app, by its name; 'context' for the context alone. Left out: everything")


def _runs_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--last", type=int, default=20, help="how many (default 20)")


def _web_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--port", type=int, default=8400, help="default 8400")
    p.add_argument("--open", action="store_true", help="open the browser")
    add_listen_options(p)


def _start_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("--port", type=int, default=8400, help="default 8400")
    p.add_argument("--no-open", dest="open", action="store_false", help="open no browser: the address stands in the terminal")
    add_listen_options(p)


def _service_options(p: argparse.ArgumentParser) -> None:
    p.add_argument("action", choices=("install", "remove", "status"), help="install: start it now and at every sign-in to this computer. "
                                                                         "remove: stop it and take it out. status: whether it runs")
    p.add_argument("--port", type=int, default=8400, help="default 8400")
    add_listen_options(p)


def _users_options(p: argparse.ArgumentParser) -> None:
    add_user_options(p)


OPTIONS = {"start": _start_options, "init": _init_options, "add": _add_options, "update": _update_options, "clone": _clone_options, "describe": _describe_options, "rename": _rename_options, "remove": _remove_options, "ask": _ask_options, "view": _view_options, "check": _check_options, "answer": _answer_options, "runs": _runs_options, "web": _web_options, "service": _service_options, "users": _users_options, **onboarding.OPTIONS, **automation_commands.OPTIONS, **call_commands.OPTIONS, **voice_commands.OPTIONS, **push_commands.OPTIONS, **home_commands.OPTIONS, **vault_commands.OPTIONS, **store_commands.OPTIONS, **backup_commands.OPTIONS, **backup_plan.OPTIONS, **record_commands.OPTIONS, **usage.OPTIONS, **doctor.OPTIONS, **skill_making.OPTIONS, **note_options.OPTIONS, **file_commands.OPTIONS}


def _options(name: str, p: argparse.ArgumentParser) -> None:
    """The options of a command; one without any has no entry."""
    OPTIONS.get(name, lambda p: None)(p)


class Version(argparse.Action):
    """Asks for the version only when somebody wants it: a clone asks Git for its commit."""

    def __call__(self, parser, *_) -> None:
        print(f"efex {version.named()}")
        parser.exit()


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="efex.py", description="Compose skills into one workspace.",
                                epilog="Every command has its own help with an example: efex.py <command> --help.")
    p.add_argument("--root", type=Path, default=None, help="folder of the workspace, default $EFEX_DIR, else the current folder; at a terminal it is asked for")
    p.add_argument("--version", action=Version, nargs=0, help="say which efex this is and end")
    sub = p.add_subparsers(dest="command", metavar="<command>")
    for name, (summary, example, fn) in GUIDE.items():
        child = sub.add_parser(name, help=summary, description=summary[:1].upper() + summary[1:] + ".",
                               formatter_class=argparse.RawDescriptionHelpFormatter,
                               epilog=f"example:\n  efex.py {example}\n\nmore: {HOME / 'README.md'}")
        _options(name, child)
        child.set_defaults(fn=fn)
    return p


def main(argv: list[str] | None = None) -> int:
    p = parser()
    args = p.parse_args(sys.argv[1:] if argv is None else argv)
    if not args.command:
        p.print_help()
        return 0
    try:
        folder = where.folder_of(args.root, args.command)
        commands.upgraded(Root(folder))
        person.asked(Root(folder), args, sys.argv[1:] if argv is None else argv)
        args.fn(Root(folder), args)
    except (EOFError, KeyboardInterrupt):  # at a question; a host that serves ends by itself
        print("\nNothing was done.", file=sys.stderr)
        return 130
    except (RootError, HostError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
