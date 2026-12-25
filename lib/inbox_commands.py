"""Commands for what waits and what runs by itself: the inbox, its answers, automations, their runs."""
from __future__ import annotations

import json

import call_commands
from apps import described, event_types
from automations import from_stored
from desk import Desk, Inbox, Runs
from record import Record
from root import Root, RootError
from runner import chat_of
from usage import Usage


def inbox(root: Root, args) -> None:
    items = Inbox(Desk(root.folder)).open()
    for item in reversed(items):
        print(f"{item['id']}. [{item['kind']}] {item['title']} ({item['created']})\n   {item['detail'][:300]}")
    print(f"\n{len(items)} open. Answer: answer <number> yes|no" if items else "Nothing waits.")


def answer(root: Root, args) -> None:
    """yes or no to an item. For an approval --prompt replaces the task the agent gets."""
    box = Inbox(Desk(root.folder))
    item = box.get(args.number)
    if item is None or item["state"] != "open":
        raise RootError(f"No open item {args.number}. See 'inbox'.")
    payload = {**item["payload"], "prompt": args.prompt} if args.prompt else None
    box.answer(args.number, Inbox.YES if args.decision == "yes" else Inbox.NO, payload)
    print(f"Item {args.number}: {args.decision}")


def runs(root: Root, args) -> None:
    for run in reversed(Runs(Desk(root.folder)).recent(args.last)):
        print(f"{run['id']}. {run['started']} {run['automation']} [{run['state']}] on {run['event']}\n   {run['answer'][:300]}")


def view_inbox(root: Root) -> dict:
    """What the dashboard shows of the inbox, the automations, their runs and the calls."""
    desk = Desk(root.folder)
    kept = {row["id"] for row in desk.rows("select id from chats where id like 'run-%'")}  # the runs that can be opened as a chat
    runs = [{**run, "chat": chat_of(run["id"]) if chat_of(run["id"]) in kept else ""} for run in Runs(desk).recent(80)]
    took = Usage(desk).of_runs([run["id"] for run in runs])
    runs = [{**run, **took.get(run["id"], {})} for run in runs]
    return {"items": Inbox(desk).open(), "automations": [from_stored(entry).stored() for entry in root.automations()], "runs": runs,
            "types": event_types(root), "apps": {app["name"]: app["title"] for app in described(root)},
            "faults": Record(desk).faults(), "events": desk.rows("select app, id, type, time, args, quiet from events order by rowid desc limit 60"), **call_commands.view(root)}


def print_view(root: Root) -> None:
    print(json.dumps(view_inbox(root), ensure_ascii=False))
