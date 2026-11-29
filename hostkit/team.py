"""What a skill's command line needs to serve a team: the options of 'web', and the accounts kept by hand.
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
    parser.add_argument("--team", action="store_true",
                        help="for several people: they sign in with an account (see 'users'). Needs FastAPI and uvicorn")
    parser.add_argument("--bind", default="127.0.0.1", metavar="ADDRESS",
                        help="the address of this computer to listen on, default 127.0.0.1. Another one only with --team "
                             "and only inside a network that encrypts itself (a VPN)")
    parser.add_argument("--public-name", action="append", default=[], metavar="NAME",
                        help="a name the host is reached by from outside, e.g. crm.example.com. A reverse proxy on this "
                             "computer does TLS and passes on to the port. May be given several times")


def listen_of(args: argparse.Namespace, accounts: Path) -> Listen:
    """accounts: the file this host keeps its accounts in, used with --team."""
    return Listen(args.port, args.bind, accounts if args.team else None, tuple(args.public_name))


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


def users(file: Path, action: str, name: str) -> None:
    """Keeps the accounts of a host: list, add (asks for the password), remove."""
    accounts = Accounts(file)
    if action == "list":
        return print("\n".join(accounts.names()) or "No account yet. Add one: users add <name>")
    if not name:
        raise HostError(f"Which account? users {action} <name>")
    if action == "add":
        return print(f"Account {accounts.add(name, _asked_password())} may sign in.")
    print(f"Account {name} removed." if accounts.remove(name) else f"There is no account {name}.")
