"""The one subscriber of the root's host: every event of an app arrives here.

An event that matches an automation becomes a turn of the root's agent, at once or after the user's
yes in the inbox. Outside the days and times an automation is active, it starts nothing. Events that arrive while such a turn runs start nothing: so no automation sets off
the next one in a chain."""
from __future__ import annotations

import json
import threading
from datetime import datetime, timedelta

from hostkit import Event, Subscriber

from apps import spoken
from automations import from_stored
from desk import Desk, Inbox, Runs
from root import Root

MAX_RUNS_AN_HOUR = 20
ROOT_APP = ""  # the prefix the root's own app is mounted under


class Receiver(Subscriber):
    def __init__(self, root: Root, desk: Desk, host) -> None:
        self._root, self._desk, self._host = root, desk, host
        self._inbox, self._runs = Inbox(desk), Runs(desk)
        self._runs.abandon()

    def receive(self, event: Event) -> None:
        quiet = self._runs.running() > 0
        new = self._desk.run("insert or ignore into events values (?, ?, ?, ?, ?, ?)", event.app, event.id, event.type,
                             event.time, json.dumps(event.args, ensure_ascii=False), int(quiet))
        self._told()
        if not new or quiet:
            return
        for automation in map(from_stored, self._root.automations()):
            if automation.matches(event.app, event.type, event.args) and automation.active.holds(datetime.now()):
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

    def idle(self) -> None:
        """Carries out what the user approved since the last look."""
        for item in self._inbox.approved():
            if self._inbox.taken(item["id"]):
                self._start(item["source"], item["payload"].get("event", ""), item["payload"].get("prompt") or item["detail"])

    def _start(self, name: str, source: str, task: str) -> None:
        hour_ago = (datetime.now() - timedelta(hours=1)).isoformat(timespec="seconds")
        if self._runs.since(hour_ago) >= MAX_RUNS_AN_HOUR:
            self._inbox.add("notice", name, f"{name}: not started", f"More than {MAX_RUNS_AN_HOUR} runs in an hour. Task: {task}")
            return self._told()
        number = self._runs.start(name, source, task)
        self._told()
        threading.Thread(target=self._run, args=(number, name, task, source.split(" ")[0]), daemon=True).start()

    def _run(self, number: int, name: str, task: str, on: str) -> None:
        """One turn of the root's agent. A permission it asks for is refused: nobody watches this turn."""
        chat, said, state = self._host.mounts[ROOT_APP].chat, [], "done"
        try:
            for event in chat.stream("auto", task, f"run-{number}"):
                if event.kind == "ask":
                    chat.answer(f"run-{number}", event.id, False)
                said += [event.text] if event.kind == "text" else [f"\n[{event.text}]\n"] if event.kind == "error" else []
        except Exception as error:  # noqa: BLE001  a run that breaks is reported, never raised into the host
            state, said = "failed", [*said, f"\n[{error}]"]
        finally:
            chat.end(f"run-{number}")
        answer = "".join(said).strip() or "(no answer)"
        self._runs.finish(number, state, answer)
        self._inbox.add("notice", name, f"{name}: {state}", answer, {"run": number, "on": on, "state": state})
        self._told()
