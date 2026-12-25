"""What the agents used up: read from their own words, the difference kept, found by what it was for, and a limit
a day that makes automations ask instead of starting by themselves."""
import json
import contextlib
import io
import unittest
from datetime import datetime
from types import SimpleNamespace

from test_desk import HOME, WON, DeskBase, FakeChat, FakeMount

from automations import Automation  # noqa: E402
from host.agents import USED, AgentChat, ClaudeCode, Codex, Pi, Pool, Used  # noqa: E402
from host.spending import Spending  # noqa: E402
from receiver import Receiver  # noqa: E402
from root import RootError  # noqa: E402
from usage import SETTING, Usage, reached, usage, view  # noqa: E402

RESULT = {"type": "result", "result": "Hi", "total_cost_usd": 0.05, "modelUsage": {
    "claude-opus": {"inputTokens": 2, "outputTokens": 4, "cacheReadInputTokens": 90, "cacheCreationInputTokens": 8},
    "claude-haiku": {"inputTokens": 10, "outputTokens": 1, "cacheReadInputTokens": 0, "cacheCreationInputTokens": 0}}}


def used_in(agent, line):
    return [event.used for event in agent.events(json.dumps(line)) if event.kind == USED]


class TestWhatAgentsSay(unittest.TestCase):
    def test_claude_code_counts_every_model_of_the_session_so_far(self):
        self.assertEqual(used_in(ClaudeCode(), RESULT), [Used(110, 90, 5, 0.05, True)])

    def test_codex_names_no_price(self):
        line = {"type": "turn.completed", "usage": {"input_tokens": 100, "cached_input_tokens": 40, "output_tokens": 7}}
        self.assertEqual(used_in(Codex(), line), [Used(100, 40, 7, None, True)])

    def test_pi_says_it_for_each_message(self):
        line = {"type": "turn_end", "message": {"content": [], "usage": {"input": 5, "output": 2, "cacheRead": 3, "cacheWrite": 1, "cost": {"total": 0.01}}}}
        self.assertEqual(used_in(Pi(), line), [Used(9, 3, 2, 0.01, False)])

    def test_an_agent_that_says_nothing_of_it_is_no_error(self):
        self.assertEqual((used_in(ClaudeCode(), {"type": "result"}), used_in(Codex(), {"type": "turn.completed"})), ([], []))

    def test_a_chat_tells_it_and_shows_nothing_of_it(self):
        lines = [json.dumps({"type": "system", "subtype": "init", "session_id": "s1"}), json.dumps(RESULT)]
        process = SimpleNamespace(stdin=SimpleNamespace(write=lambda text: None, flush=lambda: None, close=lambda: None), stdout=iter(lines),
                                  poll=lambda: None, kill=lambda: None, wait=lambda timeout=None: 0)
        chat, told = AgentChat([ClaudeCode(binary="sh")], Pool(), HOME, spawn=lambda *args, **more: process), []
        chat.used = lambda name, **answer: told.append((name, answer["agent"], answer["session"], answer["fresh"], answer["used"].written))
        kinds = [event.kind for event in chat.stream("claude", "Hi", "c1")]
        self.assertNotIn(USED, kinds)
        self.assertEqual(told, [("c1", "claude", "s1", True, 5)])


class TestUsage(DeskBase):
    def setUp(self):
        super().setUp()
        self.usage = Usage(self.desk)

    def answered(self, whole, owner="c1", app="efex", session="s1", fresh=False, usd=None):
        self.usage.add(app, "c1", owner, "claude", "", session, fresh, Used(whole, 0, 0, usd, True))

    def kept(self):
        return [row["read"] for row in self.desk.rows("select read from usage order by id")]

    def test_a_session_counted_as_a_whole_is_kept_answer_by_answer(self):
        self.answered(100, fresh=True, usd=1.0)
        self.answered(250, usd=1.5)
        self.answered(30, usd=0.1)  # the agent began to count anew
        self.assertEqual(self.kept(), [100, 150, 30])
        self.assertAlmostEqual(view(self.root)["apps"][0]["usd"], 1.6)

    def test_a_session_from_before_anybody_counted_is_where_the_counting_begins(self):
        self.answered(9000)
        self.answered(9100)
        self.assertEqual(self.kept(), [100])

    def test_what_an_app_did_for_a_run_belongs_to_the_run(self):
        number = self.runs.start("thanks", "manual", "Say thanks")
        told = Spending(self.usage.add)
        told.handed("crm", "ask-1", f"run-{number}")
        told.of("crm")("ask-1", agent="codex", model="", session="t1", fresh=True, used=Used(40, 0, 2, None, True))
        told.of("efex")(f"run-{number}", agent="claude", model="", session="s1", fresh=True, used=Used(100, 0, 1, 0.5, True))
        self.assertEqual(self.usage.of_runs([number, 99]), {number: {"tokens": 143, "usd": 0.5}})
        shown = view(self.root)
        self.assertEqual([(row["name"], row["tokens"], row["runs"]) for row in shown["automations"]], [("thanks", 143, 1)])
        self.assertEqual([(row["name"], row["tokens"]) for row in shown["apps"]], [("efex", 101), ("crm", 42)])
        self.assertEqual((shown["today"], shown["days"][0]["day"]), (143, datetime.now().date().isoformat()))
        told.handed("crm", "ask-1", "")  # asked by a person next time: it counts for itself
        told.of("crm")("ask-1", agent="codex", model="", session="t2", fresh=True, used=Used(1, 0, 0, None, True))
        self.assertEqual(view(self.root)["today"], 143)

    def receiver(self, **more):
        self.chat = FakeChat()
        self.root.save("Agency", [], [Automation("thanks", "{customer} bought {deal}", ("crm:deal.won",), mode="auto", **more).stored()])
        self.root.keep(SETTING, {"limit": 100})
        host = type("Host", (), {"mounts": {"": FakeMount(self.chat), "apps/crm": FakeMount()}, "changed": lambda self, mount: None})()
        return Receiver(self.root, self.desk, host)

    def spent(self, tokens):
        self.usage.add("efex", "c", "run-1", "claude", "", "", True, Used(tokens))

    def test_below_the_limit_an_automation_runs_by_itself(self):
        receiver = self.receiver()
        self.runs.finish(self.runs.start("other", "manual", "x"), "done", "Done: x")
        self.spent(99)
        receiver.receive(WON)
        self.settle()
        self.assertEqual((self.chat.tasks, self.inbox.open()), (["Brandt bought Contract"], []))

    def test_at_the_limit_it_asks_and_a_yes_starts_it(self):
        receiver = self.receiver()
        self.spent(100)
        receiver.receive(WON)
        receiver.idle()
        item = self.inbox.open()[0]
        self.assertEqual((self.chat.tasks, item["kind"], item["payload"]["limit"]), ([], "approval", True))
        self.inbox.answer(item["id"], "yes")
        receiver.idle()
        self.settle()
        self.assertEqual(self.chat.tasks, ["Brandt bought Contract"])

    def test_at_the_limit_one_with_a_schedule_asks_as_well(self):
        receiver = self.receiver(cron=("*/30 * * * *",))
        self.spent(100)
        self.desk.run("insert into schedules values ('thanks', '2020-01-01T00:00:00')")  # long ago: it is due
        receiver.idle()
        self.assertEqual((self.chat.tasks, [item["payload"].get("limit") for item in self.inbox.open()]), ([], [True]))

    def set_to(self, limit):
        with contextlib.redirect_stdout(io.StringIO()) as said:
            usage(self.root, SimpleNamespace(limit=limit, json=False))
        return said.getvalue()

    def test_the_limit_is_set_and_no_number_below_nothing_is_taken(self):
        self.set_to(5)
        self.assertFalse(reached(self.root, self.desk))
        self.spent(5)
        self.assertTrue(reached(self.root, self.desk))
        self.assertRaises(RootError, self.set_to, -1)
        self.assertIn("no limit", self.set_to(0))
        self.assertFalse(reached(self.root, self.desk))


if __name__ == "__main__":
    unittest.main()
