"""Commands for what waits and what runs by itself: the inbox, its answers, automations, their runs."""
from __future__ import annotations

import json

import call_commands
import schedule
from apps import described, event_types, spoken
from automations import checked, from_stored
from desk import Desk, Inbox, Runs
from root import Root, RootError
from window import Window, days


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


def _free_name(root: Root, on: str) -> str:
    """A name from the event, e.g. crm-deal-won, with a number if it is taken."""
    base, taken = on.replace(":", "-").replace(".", "-").replace("_", "-"), {entry["name"] for entry in root.automations()}
    return next(name for name in (base, *(f"{base}-{nr}" for nr in range(2, 1000))) if name not in taken)


def automation_add(root: Root, args) -> None:
    """An automation is an event, a prompt and a mode. The name is only what it is removed by."""
    types = {name: entry["args"] for name, entry in event_types(root).items()}
    active = Window(days(args.days or ""), getattr(args, "from") or "", args.to or "")
    at = schedule.parsed(args.at, args.every)
    if bool(at) == bool(args.on):
        raise RootError('An automation starts on an event (--on) or by the clock (--at "08:00" or --every 30m), one of them')
    on = args.on or schedule.ON
    new = checked(args.name or _free_name(root, on), on, args.prompt, args.mode, args.when or [], types, active, args.queue,
                  args.agent, args.model, at)
    kept = [entry for entry in root.automations() if entry["name"] != new.name]
    root.save(root.title(), root.mounts(), [*kept, new.stored()])
    waits = (", events wait while the agent works" if new.queue else "") + (f", done by {new.agent} {new.model}".rstrip() if new.agent != "auto" else "")
    print(f"Automation '{new.name}': {new.at.words() if new.at else 'on ' + new.on}, {new.mode}, active {new.active.words()}{waits}")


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
        print(f"- {item.name}: {item.at.words() if item.at else 'on ' + item.on}{f' when {when}' if when else ''} [{item.mode}{', queue' if item.queue else ''}, active {item.active.words()}]\n    {item.prompt}")
    known = "\n".join(f"  {name} ({spoken(entry['title'])}): {', '.join(f'{arg} ({kind})' for arg, kind in entry['args'].items())}"
                      for name, entry in sorted(event_types(root).items()))
    print(f"\n{len(found)} automation(s). Events the apps declare:\n{known or '  none'}")


def runs(root: Root, args) -> None:
    for run in reversed(Runs(Desk(root.folder)).recent(args.last)):
        print(f"{run['id']}. {run['started']} {run['automation']} [{run['state']}] on {run['event']}\n   {run['answer'][:300]}")


def view_inbox(root: Root) -> dict:
    """What the dashboard shows of the inbox, the automations, their runs and the calls."""
    desk = Desk(root.folder)
    return {"items": Inbox(desk).open(), "automations": root.automations(), "runs": Runs(desk).recent(15),
            "types": event_types(root), "apps": {app["name"]: app["title"] for app in described(root)},
            "events": desk.rows("select app, id, type, time, args, quiet from events order by rowid desc limit 20"), **call_commands.view(root)}


def print_view(root: Root) -> None:
    print(json.dumps(view_inbox(root), ensure_ascii=False))


def _automation_add_options(p) -> None:
    p.add_argument("--name", help="lower case; default a name made from the event. An automation of the same name is replaced")
    p.add_argument("--on", help="<app>:<event>, see 'automations'. Or by the clock: --at or --every")
    p.add_argument("--at", help='instead of --on: times of the day it starts at, e.g. "08:00" or "08:00,13:00"; the prompt knows {date} and {time}')
    p.add_argument("--every", help="instead of --on: how often it starts, e.g. 30m or 2h; with --from and --to only between those times")
    p.add_argument("--prompt", required=True, help="the task for the root's agent; {argument} is filled from the event")
    p.add_argument("--when", action="append", help='condition on an argument, e.g. "value>=5000"; may be given several times')
    p.add_argument("--mode", default="confirm", choices=("confirm", "auto"), help="confirm: the user approves each run in the inbox (default). auto: runs at once")
    p.add_argument("--queue", action="store_true",
                   help="an event that arrives while the agent works waits and starts afterwards, one at a time. For work "
                        "that is handed over piece by piece, like cards of a board")
    p.add_argument("--days", help='days it is active, e.g. "mo-fr" or "sa,su"; default every day')
    p.add_argument("--from", help="active from this time of day, HH:MM; needs --to")
    p.add_argument("--to", help='active until this time, HH:MM; "22:00" to "06:00" runs over midnight')
    p.add_argument("--agent", default="auto", help="who does it: auto (the agents in turn, default), or one by name, e.g. claude or codex")
    p.add_argument("--model", default="", help="with which model of that agent, as the agent names it; default the one it takes by itself")


OPTIONS = {"automation-add": _automation_add_options}
