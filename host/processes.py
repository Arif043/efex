"""What runs beside a host for its apps, for whoever looks after it: the command an app keeps running (its
worker), the agents that answer or wait for the next message, and the runs an app ordered. Each is listed with
what it takes of the computer, and each can be ended; a worker can be started again.

A process is counted with everything it started itself: an agent runs commands, a worker may keep a program of
its own. How busy the processor is with one is measured between two looks, in percent of one core, so a process
on several cores may show more than 100. Where the computer cannot be asked, the processes are listed without
figures. A command the host calls for a request is not listed: it ends with its answer."""
from __future__ import annotations

import os
import subprocess
import threading
import time
from pathlib import Path

from .contract import HostError
from .orders import chat_of
from .workers import source

PROC = Path("/proc")    # where Linux tells of its processes
ASK_SECONDS = 5         # how long ps may take
FIRST_SECONDS = 0.3     # the span of the first measure, when nothing was read before (Meter)
STALE_SECONDS = 20      # a reading older than this says nothing of now
FRESH_SECONDS = 1       # two looks closer together than this share one measure
WORKER, AGENT = "worker", "agent"
RUNNING, ENDED, STOPPED, ANSWERING, IDLE = "running", "ended", "stopped", "answering", "idle"


def _seconds(told: str) -> float:
    """The processor time ps prints, [days-][hours:]minutes:seconds, as seconds."""
    days, _, rest = told.rpartition("-")
    parts = [float(part) for part in rest.split(":")]
    return sum(part * 60 ** place for place, part in enumerate(reversed(parts))) + (int(days) * 86400 if days else 0)


def from_ps(start=subprocess.Popen) -> dict:
    """pid -> (parent, seconds of processor time so far, bytes of memory held) of every process, as ps says it.
    The ps that is asked is left out: it is gone when its answer is read."""
    asked = start(["ps", "-axo", "pid=,ppid=,rss=,time="], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                  stderr=subprocess.DEVNULL, text=True)
    try:
        said, _ = asked.communicate(timeout=ASK_SECONDS)
    except subprocess.TimeoutExpired:
        asked.kill()
        raise
    seen = {}
    for line in said.splitlines():
        try:
            pid, parent, kilobytes, used = line.split()
            seen[int(pid)] = (int(parent), _seconds(used), int(kilobytes) * 1024)
        except ValueError:
            continue  # a line that is no process
    seen.pop(asked.pid, None)
    return seen


def from_proc(folder: Path = PROC) -> dict:
    """The same from /proc, where every process has a folder: finer than ps, which counts whole seconds there."""
    ticks, page = os.sysconf("SC_CLK_TCK"), os.sysconf("SC_PAGE_SIZE")
    seen = {}
    for entry in folder.iterdir():
        if not entry.name.isdigit():
            continue
        try:
            stat = (entry / "stat").read_text(encoding="utf-8", errors="replace")
            told = stat[stat.rindex(")") + 2:].split()  # after the name, which may hold spaces and brackets
            seen[int(entry.name)] = (int(told[1]), (int(told[11]) + int(told[12])) / ticks, int(told[21]) * page)
        except (OSError, ValueError, IndexError):
            continue  # it ended while it was read
    return seen


def read() -> dict:
    """Every process of this computer, by the way this computer tells of them."""
    return from_proc() if (PROC / "self" / "stat").is_file() else from_ps()


def family(seen: dict, root: int) -> list[int]:
    """A process and everything it started, and what those started."""
    children: dict[int, list[int]] = {}
    for pid, (parent, _, _) in seen.items():
        children.setdefault(parent, []).append(pid)
    found, look = [], [root] if root in seen else []
    while look:
        pid = look.pop()
        found.append(pid)
        look += [child for child in children.get(pid, []) if child != pid]
    return found


class Meter:
    """Measures what the processes take: memory as it is held now, the processor between this look and the last."""

    def __init__(self, read=read, clock=time.monotonic, pause=time.sleep, first: float = FIRST_SECONDS) -> None:
        """first: the span of the first measure, when nothing was read before."""
        self._read, self._clock, self._pause, self._first, self._lock = read, clock, pause, first, threading.Lock()
        self._before: tuple[float, dict] | None = None  # when the processes were last read, and what was read
        self._shown: tuple[float, dict] | None = None   # when they were last measured, and the measure

    def _taken(self) -> dict | None:
        try:
            return self._read() or None
        except (OSError, subprocess.SubprocessError, ValueError):
            return None

    def looked(self) -> dict | None:
        """pid -> (parent, percent of one core, bytes of memory) of every process. None where the computer cannot
        be asked. Two looks within a second share one measure, so two readers do not halve each other's span."""
        with self._lock:
            now = self._clock()
            if self._shown and now - self._shown[0] < FRESH_SECONDS:
                return self._shown[1]
            if not self._before or now - self._before[0] > STALE_SECONDS:  # nothing to measure against: a short span of its own
                first = self._taken()
                if first is None:
                    return None
                self._before = (now, first)
                self._pause(self._first)
                now = self._clock()
            seen = self._taken()
            if seen is None:
                return None
            then, before = self._before
            span = max(now - then, 0.001)
            busy = lambda pid: max(0.0, seen[pid][1] - before[pid][1]) / span * 100 if pid in before else 0.0  # noqa: E731
            measure = {pid: (parent, busy(pid), memory) for pid, (parent, _, memory) in seen.items()}
            self._before, self._shown = (now, seen), (now, measure)
            return measure


def taken(measure: dict | None, pid: int | None, alone: bool = False) -> dict:
    """What a process takes with everything it started: {"cpu", "memory", "processes"}. alone: without what it
    started. Nothing where it was not measured or is gone."""
    if not measure or pid not in measure:
        return {}
    pids = [pid] if alone else family(measure, pid)
    return {"cpu": round(sum(measure[one][1] for one in pids), 1), "memory": sum(measure[one][2] for one in pids), "processes": len(pids)}


class Processes:
    def __init__(self, host, meter: Meter | None = None, clock=time.time, pid: int | None = None) -> None:
        """host: the Host whose apps are looked at. pid: the process of the host itself, this one."""
        self._host, self._meter, self._began, self._pid = host, meter or Meter(), clock(), pid or os.getpid()

    def _mount(self, prefix: str):
        mount = self._host.mounts.get(prefix)
        if mount is None:
            raise HostError("No such app")
        return mount

    def _workers(self, prefix: str, mount, measure) -> list[dict]:
        """The workers the app names, in the order it names them. name: what the app calls it."""
        running = (self._host.workers.listed() if self._host.workers else {}).get(prefix, {})
        return [self._worker(name, command, running.get(name), measure) for name, command in mount.app.workers.items()]

    def _worker(self, name: str, command: tuple, started: dict | None, measure) -> dict:
        said = {"kind": WORKER, "name": name, "command": " ".join(command)}
        if started is None:  # ended on purpose, or it could not be started
            return {**said, "state": STOPPED}
        if started["code"] is not None:
            return {**said, "state": ENDED, "code": started["code"], "began": started["began"]}
        return {**said, "state": RUNNING, "pid": started["pid"], "began": started["began"], **taken(measure, started["pid"])}

    def _named(self, mount, name: str) -> str:
        """The worker that is meant. An app with one needs no name for it; one with several says which."""
        workers = mount.app.workers
        if not workers:
            raise HostError("This app keeps nothing running")
        if not name and len(workers) == 1:
            return next(iter(workers))
        if name not in workers:
            raise HostError(f"Name one of its workers: {', '.join(workers)}")
        return name

    def _agents(self, chat, measure, order: dict | None = None, helper: str = "") -> list[dict]:
        """The agents of one chat of an app. order: the run at work in it, if one is. helper: the subagent it is.
        run: the id of the order an agent works on, "" for one that answers a person or waits."""
        working = chat_of(order) if order else None
        return [{"kind": AGENT, "state": ANSWERING if one["answering"] else IDLE, "agent": one["agent"], "label": one["label"],
                 "model": one["model"], "chat": one["chat"], "helper": helper,
                 "run": order["id"] if one["answering"] and one["chat"] == working else "",
                 "pid": one["pid"], "began": one["began"], **taken(measure, one["pid"])} for one in chat.running()]

    def _app(self, prefix: str, mount, measure) -> dict:
        orders = self._host.orders
        standing = orders.standing(prefix) if orders else {"working": None, "waiting": []}
        order = standing["working"]
        by = order["agent"] if order else ""  # "" is the app's main agent
        agents = self._agents(mount.chat, measure, None if by else order)
        for name, chat in sorted((orders.helpers(prefix) if orders else {}).items()):
            agents += self._agents(chat, measure, order if name == by else None, name)
        return {"prefix": prefix, "name": mount.name, "title": mount.app.title,
                "processes": [*self._workers(prefix, mount, measure), *agents], "waiting": len(standing["waiting"])}

    def listed(self) -> dict:
        """The host and, for every app that has something running or to run, its processes. host.all: the host with
        everything it started, which is all of this."""
        measure = self._meter.looked()
        apps = [self._app(prefix, mount, measure) for prefix, mount in sorted(self._host.mounts.items())]
        return {"measured": measure is not None, "cores": os.cpu_count() or 1,
                "host": {"pid": self._pid, "began": self._began, **taken(measure, self._pid, alone=True), "all": taken(measure, self._pid)},
                "apps": [app for app in apps if app["processes"] or app["waiting"]]}

    def _noted(self, mount, source: str, text: str) -> None:
        self._host.note(mount.name, "info", source, text)

    def stop(self, asked: dict, user: str) -> dict:
        """Ends what is named: {"app": prefix, "kind": "worker", "name"} or {"app", "kind": "agent", "chat", "helper"}.
        A worker stays ended until it is started. An agent that answers stops answering, and a run it worked on is reported to its app as failed; one that
        waits loses its process and goes on with the next message. Who did it is noted."""
        prefix, kind, chat, helper = (str(asked.get(key) or "") for key in ("app", "kind", "chat", "helper"))
        mount = self._mount(prefix)
        if kind == WORKER:
            name = self._named(mount, str(asked.get("name") or ""))
            running = name in (self._host.workers.listed() if self._host.workers else {}).get(prefix, {})
            if running:
                self._host.workers.end(prefix, name)
                self._noted(mount, source(name), f"{user} stopped it.")
            return {"stopped": running}
        if kind != AGENT:
            raise HostError("Name a worker or an agent")
        orders = self._host.orders
        order = orders.standing(prefix)["working"] if orders else None
        if order and order["agent"] == helper and chat_of(order) == chat:  # the run at work: its app hears that it failed
            stopped = orders.stop(prefix, mount)
            if stopped:
                self._noted(mount, "run", f"{order['id']}: {user} stopped it.")
            return {"stopped": stopped}
        talk = (orders.helpers(prefix).get(helper) if orders else None) if helper else mount.chat
        if talk is None:
            raise HostError("No such agent")
        stopped = talk.rest(chat) or talk.stop(chat)  # one that waits loses its process; one that answers stops answering
        if stopped:
            self._noted(mount, "agent", f"{user} ended the agent of the chat {chat or '(unnamed)'}.")
        return {"stopped": stopped}

    def start(self, asked: dict, user: str) -> dict:
        """Starts a worker of an app, anew if it runs: {"app": prefix, "name"}. An app with one worker needs no name."""
        prefix = str(asked.get("app") or "")
        mount = self._mount(prefix)
        name = self._named(mount, str(asked.get("name") or ""))
        if not self._host.workers:
            raise HostError("This app keeps nothing running")
        self._host.workers.restart(prefix, mount, name)
        started = name in self._host.workers.listed().get(prefix, {})
        if started:
            self._noted(mount, source(name), f"{user} started it.")
        return {"started": started}
