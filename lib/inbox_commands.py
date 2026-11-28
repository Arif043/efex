"""Commands for what waits and what runs by itself: the inbox, its answers, automations, their runs."""
from __future__ import annotations

import json

from apps import event_types
from automations import checked, from_stored
from desk import Desk, Inbox, Runs
from root import Root, RootError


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


def automation_add(root: Root, args) -> None:
    types = {name: entry["args"] for name, entry in event_types(root).items()}
    new = checked(args.name, args.on, args.prompt, args.mode, args.when or [], types)
    kept = [entry for entry in root.automations() if entry["name"] != new.name]
    root.save(root.title(), root.mounts(), [*kept, new.stored()])
    print(f"Automation '{new.name}': on {new.on}, {new.mode}")


def automation_remove(root: Root, args) -> None:
    kept = [entry for entry in root.automations() if entry["name"] != args.name]
    if len(kept) == len(root.automations()):
        raise RootError(f"No automation '{args.name}'")
    root.save(root.title(), root.mounts(), kept)
    print(f"Automation '{args.name}' removed")


def automations(root: Root, args) -> None:
    found = [from_stored(entry) for entry in root.automations()]
    for item in found:
        when = " and ".join(f"{field} {op} {value}" for field, op, value in item.when)
        print(f"- {item.name}: on {item.on}{f' when {when}' if when else ''} [{item.mode}]\n    {item.prompt}")
    known = "\n".join(f"  {name}: {', '.join(f'{arg} ({kind})' for arg, kind in entry['args'].items())}"
                      for name, entry in sorted(event_types(root).items()))
    print(f"\n{len(found)} automation(s). Events the apps declare:\n{known or '  none'}")


def runs(root: Root, args) -> None:
    for run in reversed(Runs(Desk(root.folder)).recent(args.last)):
        print(f"{run['id']}. {run['started']} {run['automation']} [{run['state']}] on {run['event']}\n   {run['answer'][:300]}")


def view_inbox(root: Root) -> dict:
    """What the dashboard shows of the inbox, the automations and their runs."""
    desk = Desk(root.folder)
    return {"items": Inbox(desk).open(), "automations": root.automations(), "runs": Runs(desk).recent(15),
            "types": event_types(root),
            "events": desk.rows("select app, id, type, time, args, quiet from events order by rowid desc limit 20")}


def print_view(root: Root) -> None:
    print(json.dumps(view_inbox(root), ensure_ascii=False))
