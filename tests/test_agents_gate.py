"""The agents: the check after every answer, which stands in for a stop hook."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
from host.agents.fakes import FakeAgent, FakeProcess, StayingAgent
from test_agents_chat import ChatBase

from host.agents import GATE, TEXT, AgentChat, Pool  # noqa: E402


class TestGate(ChatBase):
    """After every answer the gate is asked. Open work goes back to the agent once."""

    def chat(self, agent, answers):
        self.started, self.answers = [], list(answers)
        return AgentChat([agent], Pool(), self.store, gate=lambda: self.answers.pop(0) if self.answers else "",
                         spawn=self.spawn)

    def spawn(self, *args, **kwargs):
        self.started.append(FakeProcess(["id s1\n", "say first\n", "end\n", "say fixed\n", "end\n"]))
        return self.started[-1]

    def kinds(self, chat):
        return [(event.kind, event.text, event.id) for event in chat.stream(chat.agents()[0]["name"], "Hi", "c1")
                if event.kind in (TEXT, GATE)]

    def test_before_is_called_when_the_message_comes_and_before_the_gate_is_asked(self):
        order = []
        chat = AgentChat([StayingAgent()], Pool(), self.store, spawn=self.spawn, before=lambda: order.append("before"),
                         gate=lambda: order.append("gate") or "")
        self.started = []
        list(chat.stream(chat.agents()[0]["name"], "Hi", "c1"))
        self.assertEqual(order, ["before", "gate"])

    def test_no_open_work_no_second_turn(self):
        self.assertEqual(self.kinds(self.chat(StayingAgent(), [""])), [(TEXT, "first", "")])

    def test_open_work_goes_back_to_the_agent_once(self):
        found = self.kinds(self.chat(StayingAgent(), ["1 error", ""]))
        self.assertEqual(found, [(TEXT, "first", ""), (GATE, "1 error", ""), (TEXT, "fixed", "")])
        self.assertTrue(self.started[0].given.endswith("1 error"))
        self.assertEqual(len(self.started), 1)

    def test_what_stays_open_is_reported_and_not_chased(self):
        found = self.kinds(self.chat(StayingAgent(), ["1 error", "1 error", "1 error"]))
        self.assertEqual(found[-1], (GATE, "1 error", "open"))
        self.assertEqual(len([f for f in found if f[0] == TEXT]), 2)

    def test_agent_that_starts_per_turn_is_started_again_with_its_session(self):
        agent = FakeAgent()
        found = self.kinds(self.chat(agent, ["1 error", ""]))
        self.assertEqual([f[0] for f in found], [TEXT, GATE, TEXT])
        self.assertEqual(agent.sessions, ["", "s1"])
        self.assertEqual(self.started[1].given, "1 error")

    def test_stopped_answer_is_not_sent_back(self):
        chat = self.chat(StayingAgent(), ["1 error"])
        events = chat.stream("staying", "Hi", "c1")
        next(events)
        next(events)
        chat.stop("c1")
        self.assertEqual([event.kind for event in events if event.kind == GATE], [])
