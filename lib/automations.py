"""Automations of a root: an event of an app or the clock is the trigger, a prompt for the root's agent the action.

    on:     "crm:deal.won"           app and type of the event; "schedule" for one that starts by the clock
    at:     the times it starts at, or how often (schedule.py). Its prompt knows {date} and {time}
    when:   [["value", ">=", 5000]]  conditions on the event's typed arguments, all must hold
    prompt: "{customer} bought …"    the task; {name} is an argument of the event
    mode:   "confirm" (the user approves each run in the inbox) or "auto"
    active: on which days and between which times it reacts at all (window.py); outside, an event starts nothing
    agent:  who does it: "auto" (the agents in turn), or one of them by name, e.g. "claude" or "codex"
    model:  with which of that agent's models; empty for the one it takes by itself
    queue:  an event that arrives while the agent works waits and gets its turn afterwards, one at a time.
            Without it such an event starts nothing, so no automation sets off the next in a chain
"""
from __future__ import annotations

import re
from dataclasses import asdict, dataclass

from root import NAME, RootError
from schedule import ON as SCHEDULE
from schedule import Schedule
from schedule import from_stored as schedule_from
from window import Window
from window import from_stored as window_from

MODES = ("confirm", "auto")
AUTO = "auto"  # no agent is named: the host takes them in turn
AGENT = re.compile(r"[a-z][a-z0-9-]{0,30}")
MODEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9._:\[\]-]{0,80}")
PLACE = re.compile(r"\{([a-z_]+)\}")
CONDITION = re.compile(r"\s*([a-z_]+)\s*(>=|<=|!=|=|>|<|contains)\s*(.+?)\s*$")
TESTS = {"=": lambda a, b: a == b, "!=": lambda a, b: a != b, ">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b,
         ">": lambda a, b: a > b, "<": lambda a, b: a < b, "contains": lambda a, b: str(b).lower() in str(a).lower()}
ORDERED = ("number", "date")  # only these can be compared with < and >


def worded(value) -> str:
    """A whole number without ".0", everything else as it is."""
    return str(int(value)) if isinstance(value, float) and value.is_integer() else str(value)


@dataclass(frozen=True)
class Automation:
    name: str
    on: str
    prompt: str
    mode: str = "confirm"
    when: tuple = ()
    active: Window = Window()
    queue: bool = False
    agent: str = AUTO
    model: str = ""
    at: Schedule | None = None

    def matches(self, app: str, kind: str, args: dict) -> bool:
        return self.on == f"{app}:{kind}" and all(TESTS[op](args.get(field), value) for field, op, value in self.when)

    def task(self, args: dict) -> str:
        return PLACE.sub(lambda found: worded(args.get(found[1], found[0])), self.prompt)

    def stored(self) -> dict:
        return {**asdict(self), "when": [list(condition) for condition in self.when], "active": self.active.stored(),
                "at": self.at.stored() if self.at else None}


def from_stored(entry: dict) -> Automation:
    return Automation(entry["name"], entry["on"], entry["prompt"], entry.get("mode", "confirm"),
                      tuple(tuple(condition) for condition in entry.get("when", [])), window_from(entry.get("active")),
                      entry.get("queue") is True, entry.get("agent") or AUTO, entry.get("model") or "", schedule_from(entry.get("at")))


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


def checked(name: str, on: str, prompt: str, mode: str, conditions: list[str], types: dict,
            active: Window = Window(), queue: bool = False, agent: str = AUTO, model: str = "",
            at: Schedule | None = None) -> Automation:
    """types: "app:type" -> {argument: kind}, what the mounted apps declare. Everything is checked when the
    automation is made, so none fails only when its event comes."""
    if not NAME.fullmatch(name) or mode not in MODES or not prompt.strip():
        raise RootError(f"An automation needs a name in lower case, a prompt and a mode of {MODES}")
    if at:  # by the clock: no event, so nothing of one to fill in or to ask for
        on, types = SCHEDULE, {SCHEDULE: {"date": "date", "time": "text"}}
    if on not in types:
        raise RootError(f"No app declares the event '{on}'. Known: {', '.join(sorted(types)) or 'none'}")
    unknown = sorted(set(PLACE.findall(prompt)) - set(types[on]))
    if unknown:
        raise RootError(f"The prompt names {unknown}, but {on} has only {sorted(types[on])}")
    if not AGENT.fullmatch(agent) or (model and not MODEL.fullmatch(model)) or (model and agent == AUTO):
        raise RootError("An agent is named in lower case, e.g. claude. A model needs the agent it belongs to, not 'auto'")
    if at and (conditions or (at.times and active.start)):
        raise RootError("A schedule has no conditions, and one with times of the day needs no --from and --to")
    return Automation(name, on, prompt, mode, tuple(condition(text, types[on]) for text in conditions), active, queue, agent, model, at)
