"""Commands an agent does not run on its own word: they let a stranger's code in, let somebody sign in, open the dashboard
to others, take something away for good, or lift a limit.

The agent of the workspace may run every command of efex without a question, and it reads what strangers wrote: a file
of the context, the answer of an app, a mail that came in through one. So these few ask the person first, in the inbox
and by name, whoever talked the agent into them. A person at a terminal or on a page is not asked: they are the person.
A command knows an agent by HOST_CHAT, which the host sets for what its agents start (host/agents/chat.py)."""
from __future__ import annotations

import os
import shlex

from delegate import permitted
from desk import Desk, Inbox
from root import Root, RootError

# What each does, as the question says it. A command that only shows something is not here, but for the options it changes with.
ASKED = {"add": "take a skill in: its code runs on this computer", "update": "take in another state of a skill: its code runs on this computer",
         "store-add": "take a skill in: its code runs on this computer",
         "remove": "take an app out", "users": "change who may sign in", "service": "change the service that starts with this computer",
         "web": "start a dashboard", "start": "start a dashboard", "vault-set": "change a key in the vault", "vault-remove": "remove a key from the vault",
         "backup-restore": "replace data by an older copy", "backup-remove": "remove a backup", "backup-plan": "change when and where backups are made",
         "usage": "change the limit for automations"}
SHOWS = {"users": lambda args: getattr(args, "action", "") in ("", None, "list"), "usage": lambda args: args.limit is None,
         "service": lambda args: getattr(args, "action", "") in ("", None, "status"),
         "backup-plan": lambda args: all(getattr(args, name) is None for name in ("every", "at", "keep", "to"))}


def asked(root: Root, args, words: list[str], env=os.environ) -> None:
    """Goes on if a person said yes, or none has to. words: the command as it was typed, for the question."""
    what = ASKED.get(args.command)
    if not what or not env.get("HOST_CHAT") or not root.exists() or SHOWS.get(args.command, lambda args: False)(args):
        return
    question = f"The agent of the workspace wants to {what}:\n\n    efex {shlex.join(words)}"
    if not permitted(Inbox(Desk(root.folder)), "efex", question):
        raise RootError("Not done: this needs the yes of a person, and nobody gave it in the inbox. Tell the user what you wanted to do and "
                        "why; they can run it themselves or ask you again and answer in the inbox.")
