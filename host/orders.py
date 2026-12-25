"""Work an app orders for its own agents: the app knows when something is to be done and by whom, the host
does it and tells the app what came of it.

An app never calls the host to start anything. It keeps what it wants done, and the host asks for it: every
minute, and at once whenever the app has something new (lifecycle.onTick of the contract). The command prints

    {"runs": [{"id": "card-3", "agent": "", "prompt": "…", "by": "codex", "model": "…"}]}

agent: "" is the app's main agent, else the name of one of its subagents, which then works on its own. by and
model are the driver: which agent of this computer does the run (claude, codex …) and with which of its models.
Without by the host takes the agents in turn, with the model each starts with. The
host takes each id once, lets one run of an app work at a time, and calls lifecycle.onResult with

    {"id": "card-3", "state": "done" | "failed", "answer": "…"}

on standard input. The app lists a run until it has its result: after a host that fell, it is done again. A
result the app does not take is noted, and its order is not begun anew while this host runs.
What an app orders reaches its own agents only, never another app's and never the agent of who composes them."""
from __future__ import annotations

import json
import threading
import time

from .agents import ASK, ERROR, TEXT
from .agents.router import AUTO
from .contract import HostError
from .routes import fill

MAX_AN_HOUR = 20
HOUR = 3600
BROKEN = (HostError, ValueError, OSError, TypeError, KeyError)  # an app whose command breaks or prints something else


def _order(raw) -> dict | None:
    """What the host needs of an order, or None for one it cannot do."""
    if not isinstance(raw, dict) or not str(raw.get("id") or "").strip() or not str(raw.get("prompt") or "").strip():
        return None
    order = {"id": str(raw["id"]).strip(), "agent": str(raw.get("agent") or "").strip(), "prompt": str(raw["prompt"])}
    driver = {key: str(raw.get(key) or "").strip() for key in ("by", "model")}
    return {**order, **{key: value for key, value in driver.items() if value}}


def chat_of(order: dict) -> str:
    """The chat a run works in, with the agent that does it."""
    return f"order-{order['id']}"[:64]


class Orders:
    def __init__(self, ran=lambda *told: None, clock=time.time, start=None) -> None:
        """ran: (app, order, state, answer), told after every run, e.g. to whoever shows what ran.
        start: how a run is set to work beside the host; a test lets it work at once."""
        self._ran, self._clock, self._lock = ran, clock, threading.Lock()
        self._start = start or (lambda work: threading.Thread(target=work, daemon=True).start())
        self._waiting: dict[str, list] = {}   # prefix -> orders not begun
        self._known: set = set()              # (prefix, id) taken and not yet answered
        self._busy: set = set()               # prefixes with a run at work
        self._begun: dict[str, list] = {}     # prefix -> when its runs of the last hour began
        self._helpers: dict = {}              # (prefix, subagent) -> its chat
        self._working: dict[str, dict] = {}   # prefix -> the order at work
        self._stopped: set = set()            # (prefix, id) of runs that were ended on purpose

    def look(self, host, prefix: str, mount) -> None:
        """Asks the app what it wants done, and begins the next run if none of its runs is at work."""
        if not mount.app.on_tick:
            return
        try:
            wanted = mount.cli.json(list(mount.app.on_tick)).get("runs") or []
        except BROKEN as error:
            return host.note(mount.name, "error", "onTick", f"The app could not say what it wants done: {error}")
        with self._lock:
            for order in filter(None, map(_order, wanted)):
                if (prefix, order["id"]) not in self._known:
                    self._known.add((prefix, order["id"]))
                    self._waiting.setdefault(prefix, []).append(order)
            order = self._next(prefix)
        if order:
            self._start(lambda: self._run(host, prefix, mount, order))

    def _next(self, prefix: str) -> dict | None:
        """The order that begins now. None while one works, nothing waits, or the app had its runs of this hour."""
        begun = [at for at in self._begun.get(prefix, []) if at > self._clock() - HOUR]
        if prefix in self._busy or not self._waiting.get(prefix) or len(begun) >= MAX_AN_HOUR:
            return None
        self._busy.add(prefix)
        self._begun[prefix] = [*begun, self._clock()]
        self._working[prefix] = self._waiting[prefix].pop(0)
        return self._working[prefix]

    def _chat(self, prefix: str, mount, agent: str):
        if not agent:
            return mount.chat
        if (prefix, agent) not in self._helpers:
            self._helpers[(prefix, agent)] = helper = mount.helper(agent)
            helper.used = getattr(mount.chat, "used", None) or (lambda chat, **answer: None)  # counts for its app
        return self._helpers[(prefix, agent)]

    def _worked(self, prefix: str, mount, order: dict) -> tuple[str, str]:
        """One turn of the agent. A permission it asks for is refused: nobody watches this turn."""
        name, said = chat_of(order), []
        try:
            chat = self._chat(prefix, mount, order["agent"])
            by = order.get("by") or AUTO  # a model without an agent is no driver: the agents in turn take their own
            for event in chat.stream(by, order["prompt"], name, *([order["model"]] if by != AUTO and order.get("model") else [])):
                if event.kind == ASK:
                    chat.answer(name, event.id, False)
                said += [event.text] if event.kind == TEXT else [f"\n[{event.text}]\n"] if event.kind == ERROR else []
            chat.end(name)
        except Exception as error:  # noqa: BLE001  a run that breaks is reported to the app, never raised into the host
            return "failed", "".join([*said, f"\n[{error}]"]).strip()
        if (prefix, order["id"]) in self._stopped:  # what it said till then is no result
            return "failed", "".join([*said, "\n[The run was stopped before it was done.]"]).strip()
        return "done", "".join(said).strip() or "(no answer)"

    def _told(self, host, mount, order: dict, state: str, answer: str) -> bool:
        """Tells the app what came of its order, and returns whether it took it."""
        try:
            done = mount.cli.call(fill(mount.app.on_result, {"id": order["id"]}), json.dumps({"id": order["id"], "state": state, "answer": answer}))
        except BROKEN as error:
            host.note(mount.name, "error", "onResult", f"The app could not be told the result of {order['id']}: {error}")
            return False
        if done.returncode != 0:
            host.note(mount.name, "error", "onResult", f"The app did not take the result of {order['id']}: {done.stderr.strip() or done.stdout.strip()}")
        return done.returncode == 0

    def _run(self, host, prefix: str, mount, order: dict) -> None:
        who = (order["agent"] or "its agent") + (f" ({order['by']}{' ' + order['model'] if order.get('model') else ''})" if order.get("by") else "")
        host.note(mount.name, "info", "run", f"{order['id']}: {who} begins")
        state, answer = self._worked(prefix, mount, order)
        host.note(mount.name, "info" if state == "done" else "error", "run", f"{order['id']}: {who} {state}" + ("" if state == "done" else f": {answer}"))
        taken = not mount.app.on_result or self._told(host, mount, order, state, answer)
        with self._lock:
            self._busy.discard(prefix)
            self._working.pop(prefix, None)
            self._stopped.discard((prefix, order["id"]))
            if taken:  # an app that did not take the result still lists the order: it is not done again and again
                self._known.discard((prefix, order["id"]))
        self._ran(mount.name, order, state, answer)
        host.wake(mount)  # what the run changed is told, and the app is asked for its next order

    def standing(self, prefix: str) -> dict:
        """How the orders of an app stand: {"working": the order at work or None, "waiting": the ids not begun yet}."""
        with self._lock:
            return {"working": self._working.get(prefix), "waiting": [order["id"] for order in self._waiting.get(prefix, [])]}

    def helpers(self, prefix: str) -> dict:
        """The subagents of an app that worked on an order of their own, by name: the chat of each."""
        with self._lock:
            return {agent: chat for (held, agent), chat in self._helpers.items() if held == prefix}

    def stop(self, prefix: str, mount) -> bool:
        """Ends the run of this app that is at work. The app is told it failed: what the agent said till then is
        no result. Whether a run was at work."""
        with self._lock:
            order = self._working.get(prefix)
            if order:
                self._stopped.add((prefix, order["id"]))
        return bool(order) and self._chat(prefix, mount, order["agent"]).stop(chat_of(order))

    def forget(self, prefix: str) -> None:
        """An app leaves the host: what waited is dropped, its helpers end."""
        with self._lock:
            self._waiting.pop(prefix, None)
            self._known = {known for known in self._known if known[0] != prefix}
            gone = [self._helpers.pop(key) for key in [key for key in self._helpers if key[0] == prefix]]
        for chat in gone:
            chat.close()
