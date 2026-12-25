"""The one subscriber of the root's host: every event of an app arrives here.

An event that matches an automation becomes a turn of the root's agent, at once or after the user's
yes in the inbox. Outside the days and times an automation is active, it starts nothing, and one that is paused
never does. Events that arrive while such a turn runs start nothing, so no automation sets off the next one in a
chain; only an automation that queues lets them wait and takes them afterwards, one at a time.

An automation with a schedule starts by the clock (schedule.py), and any one starts when a person says so
(inbox_commands.py: automation-run). If the agent works at that moment, it waits and starts afterwards."""
from __future__ import annotations

import json
import threading
from datetime import datetime, timedelta

from host import Event, Subscriber

from apps import spoken
from backup_plan import Keeper
from automations import AUTO, began, from_stored
from desk import Desk, Inbox, Runs
from record import Record
from root import Root
from runner import ROOT_APP, Runner
from schedule import GRACE
from schedule import ON as SCHEDULE
from schedule import Clock
from usage import Usage, limit_of, reached

MAX_RUNS_AN_HOUR = 20
# What became of an event, kept with it: it started what matched; it came while the agent worked and started
# nothing; it waits for the agent to be free; it waited and has had its turn.
HEARD, QUIET, WAITS, WAITED = 0, 1, 2, 3


class Receiver(Subscriber):
    def __init__(self, root: Root, desk: Desk, host) -> None:
        self._root, self._desk, self._host = root, desk, host
        self._inbox, self._runs, self._record, self._clock = Inbox(desk), Runs(desk), Record(desk), Clock(desk)
        self._runner = Runner(host, self._runs, self._record, self._inbox)
        self._usage = Usage(desk)
        self._backups = Keeper(root, desk, self._told)
        self._runs.abandon()

    def _automations(self) -> list:
        return [from_stored(entry) for entry in self._root.automations()]

    def _matching(self, event: Event, waited: bool = False) -> list:
        """The automations this event starts now. waited: it arrived while the agent worked; only those that queue."""
        found = [auto for auto in self._automations() if not auto.paused and auto.matches(event.app, event.type, event.args)]
        return [auto for auto in found if auto.active.holds(datetime.now()) and (auto.queue or not waited)]

    def receive(self, event: Event) -> None:
        busy = self._runs.running() > 0
        state = (WAITS if self._matching(event, waited=True) else QUIET) if busy else HEARD
        new = self._desk.run("insert or ignore into events values (?, ?, ?, ?, ?, ?)", event.app, event.id, event.type,
                             event.time, json.dumps(event.args, ensure_ascii=False), state)
        self._told()
        for automation in self._matching(event) if new else []:
            self._triggered(automation, event) if not busy else self._missed(automation, event)

    def _missed(self, automation, event: Event) -> None:
        """An event that would have started an automation came while the agent worked. One that queues takes it
        afterwards; for any other it is gone, and the record says so."""
        if not automation.queue:
            self._record.add(event.app, "warning", "automation", f"'{automation.called}' did not start on {event.type}: the agent of the "
                             "workspace was at work. An automation that queues lets such an event wait.")

    def _told(self) -> None:
        """The pages of the workspace look again: the inbox, the runs or the events changed."""
        self._host.changed(self._host.mounts[ROOT_APP])

    def _triggered(self, automation, event: Event) -> None:
        on, source = f"{event.app}:{event.type}", f"{event.app}:{event.type} #{event.id}"
        task = automation.task({**began(datetime.now()), **event.args})
        if automation.mode == "auto" and not reached(self._root, self._desk):
            return self._start(automation.name, source, task)
        app = self._host.mounts[f"apps/{event.app}"].app
        title = spoken((app.event_types.get(event.type) or {}).get("title", event.type))
        self._inbox.add("approval", automation.name, f"{app.title}: {title}", task,
                        {"event": source, "on": on, "prompt": task, "name": automation.called, **self._why(automation)})
        self._told()

    def _why(self, automation) -> dict:
        """Why an automation that runs by itself asks this time: the automations used up what they may take a day."""
        if automation.mode != "auto":
            return {}
        self._record.add("efex", "warning", "automation", f"'{automation.called}' asks before it runs: the automations took the {limit_of(self._root):,} tokens they may take a day.")
        return {"limit": True}

    def _planned(self, automation, moment: datetime, missed: int) -> None:
        """The time of a scheduled automation has come. It goes the way of an approval: one that asks waits for
        the user's yes, one that runs by itself has it already and starts as soon as the agent is free.
        missed: how many of its times passed before this one while nobody looked; they are told, not made up for."""
        late = datetime.now() - moment > GRACE
        source, task = f"{SCHEDULE} {moment:%Y-%m-%d %H:%M}{' late' if late else ''}", automation.task(began(moment))
        if missed:
            self._runs.skipped(automation.name, source, task, f"{missed} earlier start(s) were missed while efex was not running. Only the last one is made up for.")
        full = reached(self._root, self._desk)
        item = self._inbox.add("approval", automation.name, f"{automation.called}: {moment:%H:%M}", task,
                               {"event": source, "on": SCHEDULE, "prompt": task, "name": automation.called, **(self._why(automation) if full else {})})
        if automation.mode == "auto" and not full:
            self._inbox.answer(item, Inbox.YES)
        self._told()

    def ran(self, app: str, order: dict, state: str, answer: str) -> None:
        """An app had one of its own agents do something: it is kept with the runs, and the pages are told."""
        self._runs.noted(app, order["agent"], order["id"], order["prompt"], state, answer)
        self._told()

    def used(self, **answer) -> None:
        """An agent answered: what it took is kept (usage.py)."""
        self._usage.add(**answer)

    def noted(self, app: str, level: str, source: str, text: str) -> None:
        """The host saw something of an app: it goes into the record. The pages are told of what needs a look."""
        self._record.add(app, level, source, text)
        if level in ("warning", "error"):
            self._told()

    def idle(self) -> None:
        """While the agent is free: carries out one thing the user approved, else lets one event that waited
        have its turn. One at a time, so the agent finishes a task before it gets the next. Before that, with the
        agent free or not: what is due by the clock is taken up."""
        self._backups.look()
        for automation, moment, missed in self._clock.due(self._automations()):
            self._planned(automation, moment, missed)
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
        found = next((auto for auto in self._automations() if auto.name == name), None)
        title = found.called if found else name
        if self._runs.since(hour_ago) >= MAX_RUNS_AN_HOUR:
            self._runs.skipped(name, source, task, f"More than {MAX_RUNS_AN_HOUR} runs in an hour.")
            self._inbox.add("notice", name, f"{title}: not started", f"More than {MAX_RUNS_AN_HOUR} runs in an hour. Task: {task}", {"name": title})
            return self._told()
        number = self._runs.start(name, source, task)
        self._told()
        driver = (found.agent, found.model) if found else (AUTO, "")  # the agents in turn unless it names one
        threading.Thread(target=self._run, args=(number, name, title, task, source.split(" ")[0], driver), daemon=True).start()

    def _run(self, *run) -> None:
        self._runner.run(*run)
        self._told()
