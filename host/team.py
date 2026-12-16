"""What a skill's command line needs to serve its pages: the options of 'web', and the accounts kept by hand.
A password is asked for at the terminal and never given as an argument, so it lands in no history."""
from __future__ import annotations

import argparse
import getpass
import sys
from pathlib import Path

from .accounts import Accounts
from .contract import HostError
from .listen import Listen


def add_listen_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--bind", default="0.0.0.0", metavar="ADDRESS",
                        help="the address of this computer to listen on, default 0.0.0.0: every address, so the host is "
                             "reached from the whole network (LAN). 127.0.0.1 for this computer alone")
    parser.add_argument("--public-name", action="append", default=[], metavar="NAME",
                        help="a name the host is reached by from outside, e.g. desk.example.com. A reverse proxy on this "
                             "computer does TLS and passes on to the port. May be given several times")


def listen_of(args: argparse.Namespace, accounts: Path) -> Listen:
    """accounts: the file this host keeps its accounts in."""
    return Listen(args.port, accounts, args.bind, tuple(args.public_name))


def _asked_password() -> str:
    if not sys.stdin.isatty():
        return sys.stdin.readline().rstrip("\n")
    first = getpass.getpass("Password: ")
    if first != getpass.getpass("Again: "):
        raise HostError("The two passwords differ")
    return first


def add_user_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("action", choices=("list", "add", "remove"),
                        help="add also sets a new password for an existing account and signs it out everywhere")
    parser.add_argument("name", nargs="?", default="", help="the account, for add and remove")
    parser.add_argument("--admin", action="store_true",
                        help="with add: the account keeps the accounts too. The first account always does")


def users(file: Path, action: str, name: str, admin: bool = False) -> None:
    """Keeps the accounts of a host: list, add (asks for the password), remove. It works whoever is signed
    in, so whoever reaches this command line can always get back in."""
    accounts = Accounts(file)
    if action == "list":
        shown = [f"{a.name}  (administrator)" if a.admin else a.name for a in accounts.listed()]
        return print("\n".join(shown) or "No account yet. Add one: users add <name>")
    if not name:
        raise HostError(f"Which account? users {action} <name>")
    if action == "add":
        added = accounts.add(name, _asked_password(), admin)
        return print(f"Account {added} may sign in" + (" and keeps the accounts." if accounts.is_admin(added) else "."))
    print(f"Account {name} removed." if accounts.remove(name) else f"There is no account {name}.")
