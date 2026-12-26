"""Commands an agent does not run on its own word: they let a stranger's code in, let somebody sign in, open the dashboard
to others, take something away for good, or lift a limit.

The agent of the workspace may run every command of efex without a question, and it reads what strangers wrote: a file
of the context, the answer of an app, a mail that came in through one. So these few ask the person first, in the inbox
and by name, whoever talked the agent into them. A person at a terminal or on a page is not asked: they are the person.
A command knows an agent by HOST_CHAT, which the host sets for what its agents start (host/agents/chat.py), and by the
user the host names when a call came with the key of its agents.

What waits in the inbox for a yes is a person's to answer: an agent that could answer would give itself its own yes."""
from __future__ import annotations

import os
import shlex

from delegate import permitted
from desk import Desk, Inbox
from host.access import AGENT
from root import Root, RootError

# What each does, as the question says it. A command that only shows something is not here, but for the options it changes with.
ASKED = {"add": "take a skill in: its code runs on this computer", "update": "take in another state of a skill: its code runs on this computer",
         "store-add": "take a skill in: its code runs on this computer",
         "skill-check": "try a skill out: its code runs on this computer",
         "remove": "take an app out", "users": "change who may sign in", "service": "change the service that starts with this computer",
         "web": "start a dashboard", "start": "start a dashboard", "vault-set": "change a key in the vault", "vault-remove": "remove a key from the vault",
         "backup-restore": "replace data by an older copy", "backup-remove": "remove a backup", "backup-plan": "change when and where backups are made",
         "usage": "change the limit for automations"}
SHOWS = {"users": lambda args: getattr(args, "action", "") in ("", None, "list"), "usage": lambda args: args.limit is None,
         "service": lambda args: getattr(args, "action", "") in ("", None, "status"),
         "backup-plan": lambda args: all(getattr(args, name) is None for name in ("every", "at", "keep", "to"))}


def by_agent(env=os.environ) -> bool:
    return bool(env.get("HOST_CHAT")) or env.get("HOST_USER") == AGENT


def _answers(root: Root, args) -> None:
    """An agent may put a notice away, no more."""
    item = Inbox(Desk(root.folder)).get(args.number) if root.exists() else None
    if item and item["kind"] != "notice":
        raise RootError(f"Only a person answers item {args.number}, in the inbox of the dashboard. Tell the user that it waits there.")


def asked(root: Root, args, words: list[str], env=os.environ) -> None:
    """Goes on if a person said yes, or none has to. words: the command as it was typed, for the question."""
    if not by_agent(env):
        return
    if args.command == "answer":
        return _answers(root, args)
    what = ASKED.get(args.command)
    if not what or SHOWS.get(args.command, lambda args: False)(args):
        return
    if not root.exists():  # no inbox to ask in: an agent does not get around the question by naming an empty folder
        raise RootError(f"There is no workspace in {root.folder} whose user could be asked. An agent does not do this on its own.")
    question = f"The agent of the workspace wants to {what}:\n\n    efex {shlex.join(words)}"
    if not permitted(Inbox(Desk(root.folder)), "efex", question):
        raise RootError("Not done: this needs the yes of a person, and nobody gave it in the inbox. Tell the user what you wanted to do and "
                        "why; they can run it themselves or ask you again and answer in the inbox.")
