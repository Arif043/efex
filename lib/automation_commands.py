"""Commands for the automations of a root: make or change one, pause it, start it by hand, remove it, list them."""
from __future__ import annotations

import os
import re
from dataclasses import replace
from datetime import datetime

from apps import event_types, spoken
from automations import Automation, began, checked, from_stored
from desk import Desk, Inbox
from plan import at_times, distance, spaced
from root import Root, RootError
from runner import RUN
from schedule import MANUAL, Clock
from window import Window, days


def _outside_a_run() -> None:
    """A run does the task of its automation and arranges nothing: it makes, changes, starts and removes no
    automation, not even the one it was started by. A command of a run carries the name of the run's chat."""
    if os.environ.get("HOST_CHAT", "").startswith(RUN):
        raise RootError("This is a run of an automation: it does its task and changes no automation. Tell the user what you would change.")


def _split(given, by: str) -> list[str]:
    """What an option that may be given several times holds; one value may also name several."""
    return [part.strip() for value in given or [] for part in value.split(by) if part.strip()]


def _free_name(root: Root, words: str) -> str:
    """A name from the title or the event, e.g. shop-order-paid, with a number if it is taken."""
    plain = words.lower().translate(str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"}))
    base = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:24].strip("-")
    base, taken = base if re.match(r"[a-z]", base) else f"a-{base}".strip("-"), {entry["name"] for entry in root.automations()}
    return next(name for name in (base, *(f"{base}-{nr}" for nr in range(2, 1000))) if name not in taken)


def _built(root: Root, args) -> Automation:
    """The automation as the command line names it. Times of the day and a distance become cron expressions."""
    window, events = Window(days(args.days or ""), getattr(args, "from") or "", args.to or ""), _split(args.on, ",")
    planned = [*_split(args.cron, ";"), *at_times(_split([args.at or ""], ","), window.days)]
    planned += [spaced(distance(args.every), window)] if args.every else []
    name = args.name or _free_name(root, args.title or (events[0] if events else "automation"))
    return Automation(name, args.prompt, tuple(events), tuple(planned), args.mode, (), window if events else Window(),
                      args.queue, args.agent, args.model, args.title or "", args.paused)


def _starts(item: Automation) -> str:
    return ", ".join([*(f"on {event}" for event in item.on), *(f"at {cron}" for cron in item.cron)]) or "by hand only"


def _save(root: Root, automations: list[Automation]) -> None:
    root.save(root.title(), root.mounts(), [item.stored() for item in automations])


def _all(root: Root) -> list[Automation]:
    return [from_stored(entry) for entry in root.automations()]


def _found(root: Root, name: str) -> Automation:
    found = next((item for item in _all(root) if item.name == name), None)
    if found is None:
        raise RootError(f"No automation '{name}'")
    return found


def automation_add(root: Root, args) -> None:
    """Makes an automation, or replaces the one of the same name."""
    _outside_a_run()
    types = {name: entry["args"] for name, entry in event_types(root).items()}
    new = checked(_built(root, args), _split(args.when, ";"), types)
    _save(root, [*(item for item in _all(root) if item.name != new.name), new])
    Clock(Desk(root.folder)).forget(new.name)  # its times count from now
    more = (", events wait while the agent works" if new.queue else "") + (f", done by {new.agent} {new.model}".rstrip() if new.agent != "auto" else "")
    print(f"Automation '{new.name}': {_starts(new)}, {new.mode}{', paused' if new.paused else ''}{more}")


def automation_remove(root: Root, args) -> None:
    _outside_a_run()
    _save(root, [item for item in _all(root) if item.name != _found(root, args.name).name])
    Clock(Desk(root.folder)).forget(args.name)
    print(f"Automation '{args.name}' removed")


def automation_pause(root: Root, args) -> None:
    _paused(root, args.name, True)


def automation_resume(root: Root, args) -> None:
    _paused(root, args.name, False)


def _paused(root: Root, name: str, paused: bool) -> None:
    _outside_a_run()
    found = _found(root, name)
    _save(root, [replace(item, paused=paused) if item.name == found.name else item for item in _all(root)])
    print(f"Automation '{name}' {'is paused: it starts nothing' if paused else 'is active again'}")


def automation_run(root: Root, args) -> None:
    """Starts it now, whatever would start it otherwise: the person who says so has approved it."""
    _outside_a_run()
    found, moment, box = _found(root, args.name), datetime.now(), Inbox(Desk(root.folder))
    task = found.task(began(moment))
    item = box.add("approval", found.name, f"{found.called}: by hand", task,
                   {"event": f"{MANUAL} {moment:%Y-%m-%d %H:%M}", "on": MANUAL, "prompt": task, "name": found.called})
    box.answer(item, Inbox.YES)
    print(f"Automation '{found.name}' starts as soon as the agent of the workspace is free (the dashboard must be running)")


def automations(root: Root, args) -> None:
    found = _all(root)
    for item in found:
        when = " and ".join(f"{field} {op} {value}" for field, op, value in item.when)
        marks = ", ".join(filter(None, (item.mode, "queue" if item.queue else "", "paused" if item.paused else "", f"active {item.active.words()}")))
        print(f"- {item.name}{f' ({item.title})' if item.title else ''}: {_starts(item)}{f' when {when}' if when else ''} [{marks}]\n    {item.prompt}")
    known = "\n".join(f"  {name} ({spoken(entry['title'])}): {', '.join(f'{arg} ({kind})' for arg, kind in entry['args'].items())}"
                      for name, entry in sorted(event_types(root).items()))
    print(f"\n{len(found)} automation(s). Events the apps declare:\n{known or '  none'}")


def _add_options(p) -> None:
    p.add_argument("--name", help="lower case; default a name made from the title or the event. An automation of the same name is replaced")
    p.add_argument("--title", help="what people call it, e.g. \"Morning briefing\"")
    p.add_argument("--on", action="append", help="an event that starts it, <app>:<event>, see 'automations'; may be given several times")
    p.add_argument("--cron", action="append", help='a schedule it starts by: minute hour day month weekday (Sunday is 0), e.g. "0 9 * * 1-5"; may be given several times')
    p.add_argument("--at", help='short for a schedule: times of the day, e.g. "08:00" or "08:00,13:00", on --days')
    p.add_argument("--every", help="short for a schedule: how often, e.g. 30m or 2h, on --days and between --from and --to")
    p.add_argument("--prompt", required=True, help="the task for the root's agent; {argument} is filled from the event, {date} and {time} say when it began")
    p.add_argument("--when", action="append", help='condition on an argument of its events, e.g. "value>=5000"; may be given several times, or several in one with ;')
    p.add_argument("--mode", default="confirm", choices=("confirm", "auto"), help="confirm: the user approves each run in the inbox (default). auto: runs at once")
    p.add_argument("--queue", action="store_true",
                   help="an event that arrives while the agent works waits and starts afterwards, one at a time. For work "
                        "that is handed over piece by piece, like cards of a board")
    p.add_argument("--days", help='days an event starts it on, or the days of --at and --every, e.g. "mo-fr" or "sa,su"; default every day')
    p.add_argument("--from", help="an event starts it from this time of day, HH:MM; needs --to")
    p.add_argument("--to", help='and until this time, HH:MM; "22:00" to "06:00" runs over midnight')
    p.add_argument("--agent", default="auto", help="who does it: auto (the agents in turn, default), or one by name, e.g. claude or codex")
    p.add_argument("--model", default="", help="with which model of that agent, as the agent names it; default the one it takes by itself")
    p.add_argument("--paused", action="store_true", help="it is kept and starts nothing until it is resumed")


def _name_options(p) -> None:
    p.add_argument("name", help="name of the automation")


GUIDE = {
    "automations": ("the automations of this root and the events the apps declare", "automations", automations),
    "automation-add": ("give the root's agent a task whenever an event of an app comes (--on), by the clock (--cron, --at, --every), or only by hand",
                       'automation-add --title "Thanks" --on shop:order.paid --prompt "{customer} paid {amount}. Have the shop send a thank-you." --mode confirm',
                       automation_add),
    "automation-remove": ("remove an automation", "automation-remove thanks", automation_remove),
    "automation-pause": ("an automation starts nothing until it is resumed", "automation-pause thanks", automation_pause),
    "automation-resume": ("a paused automation starts again", "automation-resume thanks", automation_resume),
    "automation-run": ("start an automation now, without its event or its time", "automation-run thanks", automation_run),
}
OPTIONS = {"automation-add": _add_options, **{name: _name_options for name in ("automation-remove", "automation-pause", "automation-resume", "automation-run")}}
