"""The one subscriber of the root's host: every event of an app arrives here.

An event that matches an automation becomes a turn of the root's agent, at once or after the user's
yes in the inbox. Outside the days and times an automation is active, it starts nothing. Events that arrive
while such a turn runs start nothing, so no automation sets off the next one in a chain; only an automation
that queues lets them wait and takes them afterwards, one at a time.

An automation with a schedule starts by the clock (schedule.py). If the agent works at that moment, it waits
and starts afterwards: its time comes once."""
from __future__ import annotations

import json
import threading
from datetime import datetime, timedelta

from host import Event, Subscriber

from apps import spoken
from automations import from_stored
from desk import Desk, Inbox, Runs
from record import Record
from root import Root
from schedule import ON as SCHEDULE
from schedule import Clock

MAX_RUNS_AN_HOUR = 20
ROOT_APP = ""  # the prefix the root's own app is mounted under
# What became of an event, kept with it: it started what matched; it came while the agent worked and started
# nothing; it waits for the agent to be free; it waited and has had its turn.
HEARD, QUIET, WAITS, WAITED = 0, 1, 2, 3


class Receiver(Subscriber):
    def __init__(self, root: Root, desk: Desk, host) -> None:
        self._root, self._desk, self._host = root, desk, host
        self._inbox, self._runs, self._record, self._clock = Inbox(desk), Runs(desk), Record(desk), Clock(desk)
        self._runs.abandon()

    def _matching(self, event: Event, waited: bool = False) -> list:
        """The automations this event starts now. waited: it arrived while the agent worked; only those that queue."""
        found = [auto for auto in map(from_stored, self._root.automations()) if auto.matches(event.app, event.type, event.args)]
        return [auto for auto in found if auto.active.holds(datetime.now()) and (auto.queue or not waited)]

    def receive(self, event: Event) -> None:
        busy = self._runs.running() > 0
        state = (WAITS if self._matching(event, waited=True) else QUIET) if busy else HEARD
        new = self._desk.run("insert or ignore into events values (?, ?, ?, ?, ?, ?)", event.app, event.id, event.type,
                             event.time, json.dumps(event.args, ensure_ascii=False), state)
        self._told()
        for automation in self._matching(event) if new and not busy else []:
            self._triggered(automation, event)

    def _told(self) -> None:
        """The pages of the workspace look again: the inbox, the runs or the events changed."""
        self._host.changed(self._host.mounts[ROOT_APP])

    def _triggered(self, automation, event: Event) -> None:
        task, source = automation.task(event.args), f"{event.app}:{event.type} #{event.id}"
        if automation.mode == "auto":
            return self._start(automation.name, source, task)
        app = self._host.mounts[f"apps/{event.app}"].app
        title = spoken((app.event_types.get(event.type) or {}).get("title", event.type))
        self._inbox.add("approval", automation.name, f"{app.title}: {title}", task,
                        {"event": source, "on": automation.on, "prompt": task})
        self._told()

    def _planned(self, automation, moment: datetime) -> None:
        """The time of a scheduled automation has come. It goes the way of an approval: one that asks waits for
        the user's yes, one that runs by itself has it already and starts as soon as the agent is free."""
        task = automation.task({"date": moment.strftime("%Y-%m-%d"), "time": moment.strftime("%H:%M")})
        item = self._inbox.add("approval", automation.name, f"{automation.name}: {automation.at.words()}", task,
                               {"event": f"{SCHEDULE} {moment:%Y-%m-%d %H:%M}", "on": SCHEDULE, "prompt": task})
        if automation.mode == "auto":
            self._inbox.answer(item, Inbox.YES)
        self._told()

    def ran(self, app: str, order: dict, state: str, answer: str) -> None:
        """An app had one of its own agents do something: it is kept with the runs, and the pages are told."""
        self._runs.noted(app, order["agent"], order["id"], order["prompt"], state, answer)
        self._told()

    def noted(self, app: str, level: str, source: str, text: str) -> None:
        """The host saw something of an app: it goes into the record. The pages are told of what needs a look."""
        self._record.add(app, level, source, text)
        if level in ("warning", "error"):
            self._told()

    def idle(self) -> None:
        """While the agent is free: carries out one thing the user approved, else lets one event that waited
        have its turn. One at a time, so the agent finishes a task before it gets the next. Before that, with the
        agent free or not: what is due by the clock is taken up."""
        for automation, moment in self._clock.due(map(from_stored, self._root.automations())):
            self._planned(automation, moment)
        if self._runs.running():
            return
        for item in self._inbox.approved():
            if self._inbox.taken(item["id"]):
                return self._start(item["source"], item["payload"].get("event", ""), item["payload"].get("prompt") or item["detail"])
        for row in self._desk.rows("select * from events where quiet = ? order by rowid limit 1", WAITS):
            self._desk.run("update events set quiet = ? where app = ? and id = ?", WAITED, row["app"], row["id"])
            event = Event(row["app"], row["id"], row["type"], row["time"], json.loads(row["args"]))
            for automation in self._matching(event, waited=True):
                self._triggered(automation, event)

    def _start(self, name: str, source: str, task: str) -> None:
        hour_ago = (datetime.now() - timedelta(hours=1)).isoformat(timespec="seconds")
        if self._runs.since(hour_ago) >= MAX_RUNS_AN_HOUR:
            self._inbox.add("notice", name, f"{name}: not started", f"More than {MAX_RUNS_AN_HOUR} runs in an hour. Task: {task}")
            return self._told()
        number = self._runs.start(name, source, task)
        self._told()
        threading.Thread(target=self._run, args=(number, name, task, source.split(" ")[0]), daemon=True).start()

    def _driver(self, name: str) -> tuple[str, str]:
        """(agent, model) the automation of this name is done by: the agents in turn unless it names one."""
        found = next((auto for auto in map(from_stored, self._root.automations()) if auto.name == name), None)
        return (found.agent, found.model) if found else ("auto", "")

    def _run(self, number: int, name: str, task: str, on: str) -> None:
        """One turn of the root's agent. A permission it asks for is refused: nobody watches this turn."""
        chat, said, state = self._host.mounts[ROOT_APP].chat, [], "done"
        try:
            agent, model = self._driver(name)
            for event in chat.stream(agent, task, f"run-{number}", model):
                if event.kind == "ask":
                    chat.answer(f"run-{number}", event.id, False)
                said += [event.text] if event.kind == "text" else [f"\n[{event.text}]\n"] if event.kind == "error" else []
        except Exception as error:  # noqa: BLE001  a run that breaks is reported, never raised into the host
            state, said = "failed", [*said, f"\n[{error}]"]
        finally:
            chat.end(f"run-{number}")
        answer = "".join(said).strip() or "(no answer)"
        self._runs.finish(number, state, answer)
        self._record.add("aios", "info" if state == "done" else "error", "automation", f"{name}: the workspace's agent {state}")
        self._inbox.add("notice", name, f"{name}: {state}", answer, {"run": number, "on": on, "state": state})
        self._told()
