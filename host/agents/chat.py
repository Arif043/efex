"""A chat with one of several agents: pass a message, get the agent's events as they arrive.

The service keeps the conversation of every chat, the caller only names the chat. A new
session begins when the chat is ended, when nobody went on with it for a day and with every new
service that has no memory. A stopped answer, a crashed process, a change of the model and a
process closed after idle time continue the same session.

A caller may name "auto" instead of an agent. Then each new conversation goes to the next agent
in turn, and an agent that has used up its quota hands the conversation to another one.
"""
from __future__ import annotations

import os
import subprocess
import threading
from pathlib import Path
from typing import Callable, Iterator

from .agent import Agent
from .events import AGENT, DONE, ERROR, FRESH, GATE, LIMIT, SESSION, TEXT, USED, AgentError, Event
from .live import Conversation, Pool, Running
from .router import AUTO, RoundRobin, handover

ASIDE_SECONDS = 90  # how long an answer beside the conversations may take


class AgentChat:
    def __init__(self, agents: list[Agent], pool: Pool, cwd: Path, *, preamble: Callable[[], str] = str,
                 env: dict | Callable[[], dict] | None = None, tidy: Callable[[Event], Event] = lambda event: event,
                 gate: Callable[[], str] = str, before: Callable[[], object] = lambda: None,
                 router: RoundRobin | None = None, spawn=subprocess.Popen) -> None:
        """preamble: text put before the first message of a conversation (what the agent is here for).
        env: variables added to the agent's environment, or a function that gives them when an agent starts. tidy: last word on every event shown.
        gate: asked after every answer; if it returns text, that is open work and the agent gets
        one more turn for it. It works like a stop hook, for every agent and without their hooks.
        before: called when a message of the user comes, before the agent sees it, e.g. so that the gate
        knows what was open already.
        router: chooses the agent for a chat that names "auto" instead of an agent."""
        self._agents = {agent.name: agent for agent in agents}
        self._pool, self._cwd, self._spawn = pool, cwd, spawn
        self._preamble, self._env, self._tidy, self._gate, self._before = preamble, env or {}, tidy, gate, before
        self._router = router or RoundRobin()
        self._active: dict[str, Conversation] = {}
        self.memory = None  # with memory(chat) -> (agent name, session) and remember(chat, agent name, session): outlives the pool
        self.used = lambda chat, **answer: None  # told what every answer took: agent, model, session, fresh, used (usage.py)

    def agents(self) -> list[dict]:
        return [agent.describe() for agent in self._agents.values()]

    def _agent(self, name: str) -> Agent:
        agent = self._agents.get(name)
        if agent is None or not agent.available():
            raise AgentError(f"Agent '{name}' is not installed on this computer")
        return agent

    def _start(self, talk: Conversation, chat: str = "", command: list[str] | None = None) -> Running:
        """chat: told to the agent's commands as HOST_CHAT, so what they start can say whom it works for.
        command: the command line, where it is not the one of the conversation."""
        cwd = self._cwd if self._cwd.is_dir() else Path.home()
        process = self._spawn(command or talk.agent.command(talk.session, talk.model), cwd=cwd,
                              env={**os.environ, **(self._env() if callable(self._env) else self._env), "HOST_CHAT": chat}, text=True, stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return Running(talk.agent, process)

    def _begin(self, chat: str, agent: Agent, model: str) -> Conversation:
        """The kept conversation of this chat, or a new one. Without a living process, or for another
        model, one is started: with the session id it continues, without one it begins again."""
        talk = self._pool.take(chat, agent) or self._recalled(chat, agent) or Conversation(agent)
        if not talk.has_process() or talk.model != model:
            talk.close()
            talk.model = model
            talk.turns = talk.turns if talk.session else 0
            talk.running = self._start(talk, chat)
        return talk

    def _recalled(self, chat: str, agent: Agent | None = None):
        """A conversation the pool no longer holds, by the session it was last answered under. Without an agent:
        the agent that answered it."""
        name, session = (self.memory.memory(chat) if self.memory and chat else None) or ("", "")
        if agent is None:
            return self._agents.get(name)
        return Conversation(agent, session=session, turns=1) if session and name == agent.name else None

    def _resolve(self, name: str, chat: str) -> tuple[Agent, bool]:
        """The agent for this message, and whether the router chose it. A routed chat stays with the
        agent it has; only a new conversation goes to the next agent in turn."""
        if name != AUTO:
            return self._agent(name), False
        kept = self._pool.agent_of(chat) or self._recalled(chat)
        agent = kept if kept and kept.available() else self._router.pick(list(self._agents.values()))
        if agent is None:
            raise AgentError("No agent is installed on this computer")
        return agent, True

    def stream(self, name: str, message: str, chat: str = "", model: str = "") -> Iterator[Event]:
        self._pool.sweep()  # first: a chat that sat idle goes on with a new process, as it would after any sweep
        agent, routed = self._resolve(name, chat)
        model = "" if routed else agent.checked(model)
        if not message.strip():
            raise AgentError("Message is empty")
        talk = self._begin(chat, agent, model)
        talk.routed, self._active[chat] = routed, talk
        self._before()
        finished = False
        try:
            talk = yield from self._answer(chat, talk, message)
            yield from self._gated(chat, talk)
            finished = True
        finally:
            self._after(chat, self._active.get(chat, talk), finished)

    def _answer(self, chat: str, talk: Conversation, message: str, named: bool = True) -> Iterator[Event]:
        """One answer. If a routed agent has used up its quota, another one takes the conversation over."""
        for event in self._turn(talk, message, named=named, chat=chat):
            if event.kind != LIMIT:
                yield event
                continue
            other = self._router.pick(list(self._agents.values()), (talk.agent.name,)) if talk.routed else None
            if other is None:
                yield Event(ERROR, event.text)
                continue
            yield Event(LIMIT, talk.agent.label)
            return (yield from self._hand_over(chat, talk, other, message))
        return talk

    def _hand_over(self, chat: str, old: Conversation, agent: Agent, message: str) -> Iterator[Event]:
        old.close()
        talk = Conversation(agent, routed=True, said=old.said[:-1])  # the last message is sent again
        talk.running = self._start(talk, chat)
        self._active[chat] = talk
        for event in self._turn(talk, message, handover(talk.said), chat=chat):
            yield Event(ERROR, event.text) if event.kind == LIMIT else event  # one hand-over an answer, no chain
        return talk

    def _turn(self, talk: Conversation, message: str, taken_over: str = "", named: bool = True, chat: str = "") -> Iterator[Event]:
        """named: the answer begins by saying which agent gives it. The round after a check does not: it
        belongs to the answer before it."""
        first = talk.turns == 0
        talk.turns += 1  # counts from the start: a stopped answer is part of the conversation too
        talk.said.append(("User", message))
        if first:
            yield from [] if taken_over else [Event(FRESH)]
        if named:
            yield Event(AGENT, talk.agent.name)
        answer = []
        for event in talk.running.turn(self._preamble() + taken_over + message if first else message):
            if event.kind == SESSION:
                talk.session = event.text
                continue
            if event.kind == USED:
                self._took(chat, talk, event.used, first)
                continue
            answer += [event.text] if event.kind == TEXT else []
            yield self._tidy(event)
        talk.said.append(("Assistant", "".join(answer)))

    def _took(self, chat: str, talk: Conversation, used, fresh: bool) -> None:
        """Says what an answer took. fresh: the session began with it. A listener that breaks takes no answer with it."""
        try:
            self.used(chat, agent=talk.agent.name, model=talk.model, session=talk.session, fresh=fresh, used=used)
        except Exception:  # noqa: BLE001
            pass

    def _gated(self, chat: str, talk: Conversation) -> Iterator[Event]:
        """One round, like a stop hook: open work goes back to the agent once. What is still open
        after that is reported, not chased. An answer the user stopped is left alone."""
        open_work = "" if talk.running.stopped else self._gate()
        if not open_work:
            return
        yield Event(GATE, open_work)
        if not (talk.agent.keeps_running and talk.has_process()):
            talk.close()
            talk.running = self._start(talk, chat)
        talk = yield from self._answer(chat, talk, open_work, named=False)
        still = "" if talk.running.stopped else self._gate()
        if still:
            yield Event(GATE, still, "open")

    def _after(self, chat: str, talk: Conversation, finished: bool) -> None:
        """A named chat keeps its conversation. The process stays only after a complete answer."""
        self._active.pop(chat, None)
        if not (chat and finished and talk.agent.keeps_running):
            talk.close()
        if chat:
            self._pool.keep(chat, talk)
        if chat and self.memory and talk.session:
            self.memory.remember(chat, talk.agent.name, talk.session)

    def aside(self, message: str, first: str = "") -> str:
        """One answer beside every conversation, as text. An agent that takes turns gives it with its quickest model,
        without the preamble, the check or a conversation that is kept: the one named as first if it is there, e.g.
        the one a chat was answered by, else the next that answers. It only speaks: a kind that can be started
        without tools is (Agent.speaking), and an agent that begins to do something all the same, asks, fails or
        takes too long is closed, as is every other when it has answered. No agent there, or none that answers: ""."""
        able = [agent for agent in self._agents.values() if agent.in_turn and agent.available()]
        for agent in sorted(able, key=lambda agent: agent.name != first):  # the first one first, the others as they stand
            said = self._spoken(agent, message)
            if said.strip():
                return said
        return ""

    def _spoken(self, agent: Agent, message: str) -> str:
        """What one agent says to a question beside the conversations, or "" if it did not just answer."""
        talk, said, whole = Conversation(agent, model=agent.quick), [], False
        late = threading.Timer(ASIDE_SECONDS, talk.close)
        try:
            talk.running = self._start(talk, command=agent.speaking(agent.quick))
            late.start()
            for event in talk.running.turn(message):
                if event.kind == USED:
                    self._took("", talk, event.used, True)
                    continue
                whole = event.kind == DONE and not talk.running.stopped
                if event.kind not in (SESSION, TEXT):
                    break
                said.append(event.text if event.kind == TEXT else "")
        except (AgentError, OSError):
            return ""
        finally:
            late.cancel()
            talk.close()
        return "".join(said) if whole else ""

    def answer(self, chat: str, request: str, allow: bool, answers: dict | None = None) -> bool:
        """answers: what the person said to questions the agent put, by the text of each question."""
        talk = self._active.get(chat)
        return bool(talk and talk.running.answer(request, allow, answers))

    def stop(self, chat: str = "") -> bool:
        """End the answer that is being written. The conversation goes on with the next message."""
        talk = self._active.get(chat)
        if talk:
            talk.close()
        return talk is not None

    def end(self, chat: str = "") -> bool:
        """End the conversation of this chat for good."""
        return any([self.stop(chat), self._pool.close(chat)])

    def running(self) -> list[dict]:
        """The agents that run for this chat's conversations now, one for each with a living process:
        {"chat", "agent", "label", "model", "pid", "began", "answering"}. answering: it works on a message;
        otherwise it waits for the next one until its idle time is up. began: when its process started, in
        seconds since 1970. For whoever shows what runs beside its program."""
        active = dict(self._active)
        waiting = [(chat, talk) for chat, talk in self._pool.held() if chat not in active]
        return [{"chat": chat, "agent": talk.agent.name, "label": talk.agent.label, "model": talk.model, "pid": talk.running.pid,
                 "began": talk.running.began, "answering": chat in active}
                for chat, talk in [*active.items(), *waiting] if talk.running and talk.running.alive()]

    def rest(self, chat: str = "") -> bool:
        """Ends the process of a chat nobody is answering in. Its conversation goes on with the next message."""
        return chat not in self._active and self._pool.rest(chat)

    def sweep(self) -> int:
        return self._pool.sweep()

    def close(self) -> None:
        for talk in list(self._active.values()):
            talk.close()
        self._pool.close_all()
