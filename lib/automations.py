"""Automations of a root: something starts them, and a prompt for the root's agent is what they do.

    name:   "thanks"                 what it is kept and removed by; title: what people call it
    on:     ["crm:deal.won"]         the events of apps that start it, each as app and type
    cron:   ["0 9 * * 1-5"]          the times it starts at by the clock (schedule.py)
            Several of both may stand side by side. With neither it starts only when a person starts it.
    when:   [["value", ">=", 5000]]  conditions on the typed arguments of its events, all must hold
    prompt: "{customer} bought …"    the task; {name} is an argument of the event, {date} and {time} say when it began
    mode:   "confirm" (the user approves each run in the inbox) or "auto"
    active: on which days and between which times an event starts it (window.py); outside, an event starts nothing
    agent:  who does it: "auto" (the agents in turn), or one of them by name, e.g. "claude" or "codex"
    model:  with which of that agent's models; empty for the one it takes by itself
    queue:  an event that arrives while the agent works waits and gets its turn afterwards, one at a time.
            Without it such an event starts nothing, so no automation sets off the next in a chain
    paused: it stays as it is and starts nothing, by an event or by the clock
"""
from __future__ import annotations

import re
from dataclasses import asdict, dataclass

from plan import from_old
from root import NAME, RootError
from schedule import ON as SCHEDULE
from schedule import crons
from window import Window
from window import from_stored as window_from

MODES = ("confirm", "auto")
AUTO = "auto"  # no agent is named: the host takes them in turn
ALWAYS = {"date": "date", "time": "text"}  # what every run knows, whatever started it
AGENT = re.compile(r"[a-z][a-z0-9-]{0,30}")
MODEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9._:/\[\]-]{0,80}")  # also "provider/model", as some agents name theirs
PLACE = re.compile(r"\{([a-z_]+)\}")
CONDITION = re.compile(r"\s*([a-z_]+)\s*(>=|<=|!=|=|>|<|contains)\s*(.+?)\s*$")
TESTS = {"=": lambda a, b: a == b, "!=": lambda a, b: a != b, ">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b,
         ">": lambda a, b: a > b, "<": lambda a, b: a < b, "contains": lambda a, b: str(b).lower() in str(a).lower()}
ORDERED = ("number", "date")  # only these can be compared with < and >


def began(moment) -> dict:
    """What every run knows of when it began."""
    return {"date": moment.strftime("%Y-%m-%d"), "time": moment.strftime("%H:%M")}


def worded(value) -> str:
    """A whole number without ".0", everything else as it is."""
    return str(int(value)) if isinstance(value, float) and value.is_integer() else str(value)


@dataclass(frozen=True)
class Automation:
    name: str
    prompt: str
    on: tuple = ()
    cron: tuple = ()
    mode: str = "confirm"
    when: tuple = ()
    active: Window = Window()
    queue: bool = False
    agent: str = AUTO
    model: str = ""
    title: str = ""
    paused: bool = False

    @property
    def called(self) -> str:
        return self.title or self.name

    def matches(self, app: str, kind: str, args: dict) -> bool:
        return f"{app}:{kind}" in self.on and all(TESTS[op](args.get(field), value) for field, op, value in self.when)

    def task(self, args: dict) -> str:
        """The prompt with what the run knows filled in. A place nothing is known for stays as it is written."""
        return PLACE.sub(lambda found: worded(args.get(found[1], found[0])), self.prompt)

    def stored(self) -> dict:
        return {**asdict(self), "on": list(self.on), "cron": list(self.cron), "when": [list(condition) for condition in self.when],
                "active": self.active.stored()}


def from_stored(entry: dict) -> Automation:
    """Also one kept before there were several triggers: "on" one event or "schedule", the times under "at"."""
    window, on = window_from(entry.get("active")), entry.get("on") or []
    old = from_old(entry.get("at"), window)
    events = tuple(on) if isinstance(on, list) else () if on == SCHEDULE else (on,)
    return Automation(entry["name"], entry["prompt"], events, tuple(entry.get("cron") or old), entry.get("mode", "confirm"),
                      tuple(tuple(condition) for condition in entry.get("when", [])), Window() if old else window,
                      entry.get("queue") is True, entry.get("agent") or AUTO, entry.get("model") or "",
                      entry.get("title") or "", entry.get("paused") is True)


def shared(on: tuple, types: dict) -> dict:
    """The arguments every one of these events carries, each with its kind: what a condition may ask for."""
    carried = [set(types[event].items()) for event in on]
    return dict(set.intersection(*carried)) if carried else {}


def condition(text: str, declared: dict) -> tuple:
    """'value>=5000' as (field, operator, value), the value in the type the event declares."""
    found = CONDITION.fullmatch(text)
    if not found or found[1] not in declared:
        raise RootError(f"Condition '{text}' is not '<argument> <operator> <value>' with one of {sorted(declared)}")
    field, op, raw = found.groups()
    kind = declared[field]
    if op in (">=", "<=", ">", "<") and kind not in ORDERED:
        raise RootError(f"'{field}' is {kind}: it can be compared with =, != and contains only")
    try:
        value = float(raw) if kind == "number" else (raw.lower() in ("true", "yes", "1")) if kind == "bool" else raw
    except ValueError:
        raise RootError(f"'{raw}' is not a number, but '{field}' is") from None
    return field, op, value


def _triggers(new: Automation, types: dict) -> None:
    unknown = [event for event in new.on if event not in types]
    if unknown:
        raise RootError(f"No app declares the event '{unknown[0]}'. Known: {', '.join(sorted(types)) or 'none'}")
    known = set(ALWAYS).union(*(types[event] for event in new.on))
    missing = sorted(set(PLACE.findall(new.prompt)) - known)
    if missing:
        raise RootError(f"The prompt names {missing}, but what starts it carries only {sorted(known)}")


def checked(new: Automation, conditions: list[str], types: dict) -> Automation:
    """types: "app:type" -> {argument: kind}, what the mounted apps declare. Everything is checked when the
    automation is made, so none fails only when its event comes. conditions: as written, e.g. "value>=5000"."""
    if not NAME.fullmatch(new.name) or new.mode not in MODES or not new.prompt.strip():
        raise RootError(f"An automation needs a name in lower case, a prompt and a mode of {MODES}")
    _triggers(new, types)
    if not AGENT.fullmatch(new.agent) or (new.model and not MODEL.fullmatch(new.model)) or (new.model and new.agent == AUTO):
        raise RootError("An agent is named in lower case, e.g. claude. A model needs the agent it belongs to, not 'auto'")
    if conditions and not new.on:
        raise RootError("A condition asks for what an event carries: it needs an event (--on)")
    when = tuple(condition(text, shared(new.on, types)) for text in conditions)
    return Automation(**{**asdict(new), "active": new.active, "on": tuple(dict.fromkeys(new.on)), "cron": crons(new.cron), "when": when})
