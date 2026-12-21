"""One run of an automation: a turn of the root's agent that nobody asked for in a chat.

The run is a chat like any other of the workspace's agent, kept under the name "run-<number>" for every account:
whoever opens it from the automation's history sees each step, also while it is still coming, and may go on
writing there. Only a run that failed, or that was not done, is put into the inbox; what a run answered stands with
the run. Nobody watches a run, so its answer ends in a line that says how it ended: DONE and what it did, or NOT_DONE
and what is missing, e.g. when its task does not say enough to do it. Only a run whose last such line is DONE is done:
one without any is held as well, so what an agent left unsaid reaches a person instead of passing for done."""
from __future__ import annotations

from typing import Iterator

from host.keeping import recorded

from chats import SHARED
from desk import Inbox, Runs
from record import Record

ROOT_APP = ""  # the prefix the root's own app is mounted under
RUN = "run-"   # how the chat of a run is named: by it a command knows it was called from a run
# What the agent is told before the task: a task reads like a wish ("call me when a customer is added"), and an
# agent that does not know the moment has come sets up what it was started by.
FRAME = """[This is a run of the automation "{title}", started by {cause}. What it waits for has happened: do the \
task below now, once, and report what you did. It is no request to set anything up: make, change, pause, start \
and remove no automation. Nobody watches this run: if the task does not say enough to do it, for a task across apps \
how it is split and in which order, do nothing. End your answer with a line of its own, in these words whatever \
language you answer in: "{done}" and what you did, or "{not_done}" and what is missing or stopped you and how you \
would do it.]

{task}"""
CAUSES = {"schedule": "its schedule", "manual": "a person, by hand"}
DONE, NOT_DONE, HELD = "Done:", "Not done:", "held"  # how a run says it ended, and the state of one that was not done
LEVELS = {"done": "info", HELD: "warning"}  # how the record keeps a run that ended so; any other is an error


def chat_of(number: int) -> str:
    return f"{RUN}{number}"


def framed(title: str, on: str, task: str) -> str:
    """The task as the agent gets it: with what this turn is, so it does the task instead of arranging for it."""
    return FRAME.format(title=title, cause=CAUSES.get(on, f"the event {on}"), task=task, done=DONE, not_done=NOT_DONE)


def held(answer: str) -> bool:
    """The run is not done: its last line of how it ended says so, or it has none. Markdown around it counts not."""
    said = [line.strip().lstrip("*_`> ") for line in answer.splitlines()]
    ends = [line for line in said if line.startswith((DONE, NOT_DONE))]
    return not ends or ends[-1].startswith(NOT_DONE)


class Runner:
    def __init__(self, host, runs: Runs, record: Record, inbox: Inbox) -> None:
        self._host, self._runs, self._record, self._inbox = host, runs, record, inbox

    def _events(self, chat: str, task: str, told: str, agent: str, model: str) -> Iterator:
        """The agent's answer, with what the agents it hands work to do, kept as a chat and read by any page.
        told: the task as the agent gets it; the chat keeps the task as the automation says it."""
        mount = self._host.mounts[ROOT_APP]
        events = mount.chat.stream(agent, told, chat, model)
        relay, keeper, answers = (getattr(self._host, name, None) for name in ("relay", "keeper", "answers"))
        if relay:
            events = relay.merged(chat, events, lambda: mount.chat.stop(chat))
        if keeper and keeper.keeps(getattr(mount, "name", "")):
            keeper.begin(chat, SHARED, agent, task, [])
            events = recorded(keeper, chat, events)
        return answers.begin(chat, events).read() if answers else events

    def _answered(self, chat: str, task: str, told: str, agent: str, model: str) -> tuple[str, str]:
        """(state, what the agent said). A permission it asks for is refused: nobody watches this turn."""
        talk, said, state = self._host.mounts[ROOT_APP].chat, [], "done"
        try:
            for event in self._events(chat, task, told, agent, model):
                if event.kind == "ask":
                    talk.answer(chat, event.id, False)
                if event.kind == "error":
                    state = "failed"
                said += [event.text] if event.kind == "text" else [f"\n[{event.text}]\n"] if event.kind == "error" else []
        except Exception as error:  # noqa: BLE001  a run that breaks is reported, never raised into the host
            state, said = "failed", [*said, f"\n[{error}]"]
        answer = "".join(said).strip() or "(no answer)"
        return (HELD if state == "done" and held(answer) else state), answer

    def run(self, number: int, name: str, title: str, task: str, on: str, driver: tuple[str, str]) -> None:
        state, answer = self._answered(chat_of(number), task, framed(title, on, task), *driver)
        self._host.mounts[ROOT_APP].chat.end(chat_of(number))  # its process ends; its session is kept with the chat
        self._runs.finish(number, state, answer)
        self._record.add("efex", LEVELS.get(state, "error"), "automation", f"{name}: the workspace's agent {state}")
        if state != "done":
            self._inbox.add("notice", name, f"{title}: {state}", answer, {"run": number, "on": on, "state": state, "name": title})
