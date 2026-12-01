"""The agents: agents taken in turn, and a conversation handed over when one has used up its quota."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of aios: host
import tempfile
import unittest
from pathlib import Path

from host.agents.fakes import FakeAgent, FakeProcess

from host.agents import AGENT, AUTO, DONE, ERROR, FRESH, LIMIT, TEXT, AgentChat, AgentError, Event, Pool, RoundRobin


class Named(FakeAgent):
    def command(self, session, model):
        return [self.name, *super().command(session, model)[1:]]


class First(Named):
    name, label = "first", "First"


class Second(Named):
    name, label = "second", "Second"


class Missing(FakeAgent):
    name = "missing"

    def available(self):
        return False


class TestRoundRobin(unittest.TestCase):
    def test_agents_are_taken_in_turn(self):
        agents, router = [First(), Second()], RoundRobin()
        self.assertEqual([router.pick(agents).name for _ in range(4)], ["first", "second", "first", "second"])

    def test_missing_and_skipped_agents_are_passed_over(self):
        agents, router = [First(), Missing(), Second()], RoundRobin()
        self.assertEqual([router.pick(agents).name for _ in range(3)], ["first", "second", "first"])
        self.assertEqual(router.pick(agents, ("first",)).name, "second")
        self.assertIsNone(router.pick([Missing()]))


class TestRoutedChat(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.started = []
        self.lines = {"first": ["id f1\n", "say one\n"], "second": ["id s1\n", "say two\n"]}
        self.chat = AgentChat([First(), Second()], Pool(), Path(tmp.name), preamble=lambda: "PRE ", spawn=self.spawn)

    def spawn(self, command, **kwargs):
        self.started.append((command[0], FakeProcess(self.lines[command[0]])))
        return self.started[-1][1]

    def kinds(self, agent, chat, message="Hi"):
        return [(event.kind, event.text) for event in self.chat.stream(agent, message, chat)]

    def test_new_chats_go_to_the_agents_in_turn(self):
        answers = [self.kinds(AUTO, chat)[1:3] for chat in ("c1", "c2", "c3")]
        self.assertEqual(answers, [[(AGENT, "first"), (TEXT, "one")], [(AGENT, "second"), (TEXT, "two")],
                                   [(AGENT, "first"), (TEXT, "one")]])

    def test_a_chat_stays_with_its_agent(self):
        self.kinds(AUTO, "c1")
        self.assertEqual(self.kinds(AUTO, "c1"), [(AGENT, "first"), (TEXT, "one"), (DONE, "")])
        self.assertEqual(self.kinds(AUTO, "c2")[1], (AGENT, "second"))

    def test_a_used_up_agent_hands_the_chat_over(self):
        self.kinds(AUTO, "c1", "Call Meier")
        self.lines["first"] = ["limit\n"]
        events = self.kinds(AUTO, "c1", "And then?")
        self.assertEqual(events, [(AGENT, "first"), (LIMIT, "First"), (AGENT, "second"), (TEXT, "two"), (DONE, "")])
        given = self.started[-1][1].given
        self.assertTrue(given.startswith("PRE "))
        for part in ("User: Call Meier", "Assistant: one", "used up its quota"):
            self.assertIn(part, given)
        self.assertTrue(given.endswith("And then?"))
        self.assertEqual(given.count("And then?"), 1)
        self.assertTrue(self.started[1][1].killed or self.started[1][1].ended)

    def test_the_chat_stays_with_the_agent_that_took_over(self):
        self.lines["first"] = ["limit\n"]
        self.kinds(AUTO, "c1")
        self.assertEqual(self.kinds(AUTO, "c1"), [(AGENT, "second"), (TEXT, "two"), (DONE, "")])

    def test_without_another_agent_the_limit_is_an_error(self):
        self.lines.update(first=["limit\n"], second=["limit\n"])
        events = self.kinds(AUTO, "c1")
        self.assertEqual(events[:3], [(FRESH, ""), (AGENT, "first"), (LIMIT, "First")])
        self.assertEqual(events[3:], [(AGENT, "second"), (ERROR, "quota used up"), (DONE, "")])

    def test_a_chosen_agent_is_not_left(self):
        self.lines["first"] = ["limit\n"]
        self.assertEqual(self.kinds("first", "c1"), [(FRESH, ""), (AGENT, "first"), (ERROR, "quota used up"), (DONE, "")])
        self.assertEqual([name for name, _ in self.started], ["first"])

    def test_no_agent_at_all_is_refused(self):
        chat = AgentChat([Missing()], Pool(), Path("."), spawn=self.spawn)
        with self.assertRaises(AgentError):
            list(chat.stream(AUTO, "Hi"))


if __name__ == "__main__":
    unittest.main()
