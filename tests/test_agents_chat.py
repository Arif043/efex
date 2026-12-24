"""The agents: the chat service, conversations that stay alive, questions and the choice of a model."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import tempfile
import unittest
from pathlib import Path

from host.agents.fakes import FakeAgent, FakeProcess, StayingAgent

from host.agents import AGENT, ASK, DONE, ERROR, FRESH, TEXT, AgentChat, AgentError, Event, Pool  # noqa: E402


class ChatBase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.store = Path(self.tmp.name)


class TestChat(ChatBase):
    def chat(self, *processes):
        self.agent, self.processes = FakeAgent(), list(processes)
        return AgentChat([self.agent], Pool(), self.store, preamble=lambda: "SKILL.md ", spawn=lambda *a, **k: self.processes.pop(0))

    def test_first_turn_is_fresh_and_carries_the_preamble(self):
        first, second = FakeProcess(["id t1\n", "say hello\n"]), FakeProcess(["say again\n"])
        chat = self.chat(first, second)
        self.assertEqual(list(chat.stream("fake", "Hi", "c1")), [Event(FRESH), Event(AGENT, "fake"), Event(TEXT, "hello"), Event(DONE)])
        self.assertIn("SKILL.md", first.given)
        self.assertEqual(list(chat.stream("fake", "Again", "c1")), [Event(AGENT, "fake"), Event(TEXT, "again"), Event(DONE)])
        self.assertEqual((second.given, self.agent.sessions), ("Again", ["", "t1"]))

    def test_ended_conversation_is_not_resumed(self):
        chat = self.chat(FakeProcess(["id t1\n"]), FakeProcess([]))
        list(chat.stream("fake", "Hi", "c1"))
        self.assertTrue(chat.end("c1"))
        self.assertEqual(next(chat.stream("fake", "Again", "c1")), Event(FRESH))
        self.assertEqual(self.agent.sessions, ["", ""])

    def test_failed_agent_reports_its_last_lines(self):
        events = list(self.chat(FakeProcess(["not logged in\n"], code=1)).stream("fake", "Hi"))
        self.assertEqual(events[2:], [Event(ERROR, "not logged in"), Event(DONE)])

    def test_an_aside_is_one_answer_as_text_that_no_conversation_keeps(self):
        asked = FakeProcess(["id t9\n", "say Card\n", "say board\n"])
        chat = self.chat(asked)
        self.agent.quick = "big"
        self.assertEqual(chat.aside("Name it"), "Cardboard")
        self.assertEqual((asked.given, self.agent.started), ("Name it", [("", "big")]))  # no preamble, the quick model

    def test_an_aside_only_speaks_and_is_nothing_where_it_fails(self):
        for lines, code in ((["say I look\n", "ask r1\n", "say never\n"], 0), (["not logged in\n"], 1)):
            self.assertEqual(self.chat(FakeProcess(lines, code)).aside("Name it"), "")
        chat = self.chat()
        self.agent.in_turn = False  # nobody to ask
        self.assertEqual(chat.aside("Name it"), "")

    def test_an_aside_goes_first_to_the_agent_that_is_named_and_on_to_the_next_that_answers(self):
        fake, staying, started = FakeAgent(), StayingAgent(), []

        def spawn(command, **given):
            started.append(command[0])
            return FakeProcess(["say I am\n", "end\n"] if len(started) > 1 else ["not logged in\n"], 0 if len(started) > 1 else 1)
        staying.command = lambda session, model: ["staying"]
        chat = AgentChat([fake, staying], Pool(), self.store, spawn=spawn)
        self.assertEqual((chat.aside("Name it", "staying"), started), ("I am", ["staying", "fake"]))

    def test_unknown_agent_and_empty_message_are_refused(self):
        chat = self.chat(FakeProcess([]))
        for name, message in (("other", "Hi"), ("fake", "  ")):
            with self.assertRaises(AgentError):
                list(chat.stream(name, message))

    def test_agent_that_cannot_stay_is_ended_after_its_turn(self):
        process = FakeProcess(["say hi\n", "end\n", "never read\n"])
        list(self.chat(process).stream("fake", "Hi", "c1"))
        self.assertTrue(process.killed)


class TestLiveAgents(ChatBase):
    def setUp(self):
        super().setUp()
        self.started, self.now = [], [0.0]
        self.pool = Pool(idle_seconds=60, clock=lambda: self.now[0])
        self.staying = StayingAgent()
        self.chat = AgentChat([self.staying, FakeAgent()], self.pool, self.store, spawn=self.spawn)

    def spawn(self, *args, **kwargs):
        self.started.append(FakeProcess(["id s1\n", "say one\n", "end\n", "ask r1\n", "say two\n", "end\n"]))
        return self.started[-1]

    def turn(self, agent="staying", chat="c1"):
        return [event.text or event.kind for event in self.chat.stream(agent, "Hi", chat)
                if event.kind in (TEXT, FRESH)]

    def test_one_process_serves_the_turns_of_a_chat(self):
        self.assertEqual(self.turn() + self.turn(), ["fresh", "one", "two"])
        self.assertEqual(len(self.started), 1)
        self.assertFalse(self.started[0].killed)

    def test_every_chat_has_its_own_process(self):
        self.turn(chat="c1")
        self.turn(chat="c2")
        self.assertEqual(len(self.started), 2)

    def test_dead_process_is_replaced_and_continues_the_session(self):
        self.turn()
        self.started[0].killed = True
        self.assertEqual(self.turn(), ["one"])
        self.assertEqual(self.staying.sessions, ["", "s1"])
        self.assertNotIn("SKILL.md", self.started[1].given)

    def test_idle_conversation_loses_its_process_and_goes_on_under_its_session(self):
        self.turn()
        self.now[0] = 61.0
        self.assertEqual(self.chat.sweep(), 1)
        self.assertTrue(self.started[0].killed)
        self.assertEqual(self.chat.sweep(), 0)  # a second look ends nothing twice
        self.assertEqual(self.turn(), ["one"])
        self.assertEqual(self.staying.sessions, ["", "s1"])
        self.assertNotIn("SKILL.md", self.started[1].given)

    def test_a_message_after_idle_time_needs_no_sweep_before_it(self):
        self.turn()
        self.now[0] = 61.0
        self.assertEqual(self.turn(), ["one"])
        self.assertEqual((self.started[0].killed, self.staying.sessions), (True, ["", "s1"]))

    def test_a_conversation_nobody_went_on_with_for_long_is_forgotten(self):
        self.chat = AgentChat([self.staying], Pool(idle_seconds=60, clock=lambda: self.now[0], kept_seconds=600), self.store, spawn=self.spawn)
        self.turn()
        self.now[0] = 599.0
        self.assertEqual(self.turn(), ["one"])  # each message counts the time anew
        self.now[0] = 1200.0
        self.assertEqual(self.turn(), ["fresh", "one"])
        self.assertEqual(self.staying.sessions, ["", "s1", ""])

    def test_stop_ends_the_answer_but_not_the_conversation(self):
        events = self.chat.stream("staying", "Hi", "c1")
        self.assertEqual([next(events), next(events)], [Event(FRESH), Event(AGENT, "staying")])
        self.assertEqual(next(events), Event(TEXT, "one"))
        self.assertTrue(self.chat.stop("c1"))
        events.close()
        self.assertTrue(self.started[0].killed)
        self.assertEqual(self.turn(), ["one"])
        self.assertEqual(self.staying.sessions, ["", "s1"])

    def test_stop_without_a_running_answer_changes_nothing(self):
        self.turn()
        self.assertFalse(self.chat.stop("c1"))
        self.assertFalse(self.started[0].killed)

    def test_new_chat_and_another_agent_end_the_conversation(self):
        self.turn()
        self.assertTrue(self.chat.end("c1"))
        self.assertTrue(self.started[0].killed)
        self.assertEqual(self.turn(), ["fresh", "one"])
        self.turn(agent="fake")
        self.assertTrue(self.started[1].killed)

    def test_chat_without_a_name_keeps_nothing(self):
        self.turn(chat="")
        self.assertTrue(self.started[0].killed)

    def test_question_is_answered_once_and_only_while_the_turn_runs(self):
        self.turn()
        events = self.chat.stream("staying", "Hi", "c1")
        named, asked = next(events), next(events)
        self.assertEqual((named.kind, asked.kind, asked.id), (AGENT, ASK, "r1"))
        self.assertFalse(self.chat.answer("c1", "other", True))
        self.assertTrue(self.chat.answer("c1", "r1", True))
        self.assertFalse(self.chat.answer("c1", "r1", True))
        self.assertTrue(self.started[0].given.endswith("<r1:True>"))
        list(events)
        self.assertFalse(self.chat.answer("c1", "r1", True))

    def test_answers_to_questions_reach_the_agent(self):
        self.turn()
        events = self.chat.stream("staying", "Hi", "c1")
        next(events), next(events)
        self.assertTrue(self.chat.answer("c1", "r1", True, {"How often?": "Weekly"}))
        self.assertTrue(self.started[0].given.endswith("<r1:True:{'How often?': 'Weekly'}>"))
        list(events)


class TestModelChoice(ChatBase):
    def setUp(self):
        super().setUp()
        self.started, self.agent = [], StayingAgent()
        self.chat = AgentChat([self.agent], Pool(), self.store, spawn=self.spawn)

    def spawn(self, *args, **kwargs):
        self.started.append(FakeProcess(["id s1\n", "say one\n", "end\n", "say two\n", "end\n"]))
        return self.started[-1]

    def turn(self, model=""):
        return [event.kind for event in self.chat.stream("staying", "Hi", "c1", model)]

    def test_model_is_passed_when_the_agent_starts(self):
        self.turn("big")
        self.assertEqual(self.agent.started, [("", "big")])

    def test_another_model_restarts_the_process_and_keeps_the_conversation(self):
        self.assertEqual(self.turn()[0], FRESH)
        self.assertNotIn(FRESH, self.turn("big"))
        self.assertTrue(self.started[0].killed)
        self.assertEqual(self.agent.started, [("", ""), ("s1", "big")])
        self.turn("big")
        self.assertEqual(len(self.started), 2)

    def test_unknown_model_is_refused_before_anything_starts(self):
        with self.assertRaises(AgentError):
            self.turn("unknown")
        self.assertEqual(self.started, [])

    def test_agents_are_described_with_their_models(self):
        described = self.chat.agents()[0]
        self.assertEqual(described["models"], [{"id": "", "label": "Default"}, {"id": "big", "label": "Big"}])
        self.assertTrue(described["asks"])
