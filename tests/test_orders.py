"""The host: an app orders work for its own agents, the host does it and tells the app what came of it."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of aios: host
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from host import HostError, load
from host.agents import Event
from host.chat import helper_chat
from host.agents import Pool
from host.orders import MAX_AN_HOUR, Orders


class FakeChat:
    def __init__(self, says="done it", breaks=False):
        self.says, self.breaks, self.tasks, self.refused, self.ended = says, breaks, [], [], []

    def stream(self, agent, task, chat, *model):
        self.tasks.append((agent, task, chat, *model))
        if self.breaks:
            raise RuntimeError("the agent fell")
        yield Event("ask", "may I?", "q1")
        yield Event("text", self.says)

    def answer(self, chat, request, allow):
        self.refused.append((request, allow))

    def end(self, chat):
        self.ended.append(chat)

    def close(self):
        self.ended.append("closed")


class FakeCli:
    """An app that wants what 'wanted' holds, until it is told the result."""
    def __init__(self, wanted):
        self.wanted, self.results = list(wanted), []

    def json(self, args):
        return {"runs": list(self.wanted)}

    def call(self, args, stdin=""):
        self.results.append((args, json.loads(stdin)))
        self.wanted = [order for order in self.wanted if order["id"] != args[-1]]
        return SimpleNamespace(returncode=0, stderr="", stdout="")


class OrdersBase(unittest.TestCase):
    def app(self, wanted, chat=None, helpers=None, tick=("tick",)):
        self.chat, self.helpers = chat or FakeChat(), helpers or {}
        self.cli, self.told, self.now = FakeCli(wanted), [], [1000.0]
        self.mount = SimpleNamespace(app=SimpleNamespace(on_tick=tick, on_result=("result", "{id}")), cli=self.cli, chat=self.chat,
                                     name="board", helper=lambda name: self.helpers.setdefault(name, FakeChat(f"{name} did it")))
        self.orders = Orders(lambda *told: self.told.append(told), clock=lambda: self.now[0], start=lambda work: work())
        self.notes = []
        self.host = SimpleNamespace(wake=lambda mount: self.orders.look(self.host, "apps/board", mount), note=lambda *told: self.notes.append(told))
        return self.orders


class TestOrders(OrdersBase):
    def test_an_order_is_done_by_the_apps_agent_and_the_app_hears_what_came_of_it(self):
        self.app([{"id": "card-3", "prompt": "Write the offer."}]).look(self.host, "apps/board", self.mount)
        self.assertEqual(self.chat.tasks, [("auto", "Write the offer.", "order-card-3")])
        self.assertEqual(self.cli.results, [(["result", "card-3"], {"id": "card-3", "state": "done", "answer": "done it"})])
        self.assertEqual((self.chat.refused, self.chat.ended), ([("q1", False)], ["order-card-3"]))
        self.assertEqual(self.told, [("board", {"id": "card-3", "agent": "", "prompt": "Write the offer."}, "done", "done it")])

    def test_a_subagent_named_in_the_order_works_on_its_own(self):
        self.app([{"id": "card-3", "agent": "worker", "prompt": "Write the offer."}]).look(self.host, "apps/board", self.mount)
        self.assertEqual((self.chat.tasks, self.helpers["worker"].tasks), ([], [("auto", "Write the offer.", "order-card-3")]))
        self.assertEqual(self.cli.results[0][1]["answer"], "worker did it")
        self.orders.forget("apps/board")
        self.assertEqual(self.helpers["worker"].ended[-1], "closed")

    def test_an_order_may_name_its_driver_and_a_model_needs_an_agent(self):
        self.app([{"id": "a", "agent": "worker", "prompt": "One.", "by": "codex", "model": "gpt-5"},
                  {"id": "b", "prompt": "Two.", "by": "claude"}, {"id": "c", "prompt": "Three.", "model": "gpt-5"}]).look(self.host, "apps/board", self.mount)
        self.assertEqual(self.helpers["worker"].tasks, [("codex", "One.", "order-a", "gpt-5")])
        self.assertEqual(self.chat.tasks, [("claude", "Two.", "order-b"), ("auto", "Three.", "order-c")])
        self.assertIn(("board", "info", "run", "a: worker (codex gpt-5) begins"), self.notes)

    def test_a_run_that_breaks_is_told_to_the_app_as_failed(self):
        self.app([{"id": "a", "prompt": "x"}], FakeChat(breaks=True)).look(self.host, "apps/board", self.mount)
        self.assertEqual((self.cli.results[0][1]["state"], "the agent fell" in self.cli.results[0][1]["answer"]), ("failed", True))

    def test_an_order_the_app_still_lists_is_not_begun_twice_and_runs_follow_one_another(self):
        held = []
        orders = self.app([{"id": "a", "prompt": "one"}, {"id": "b", "prompt": "two"}])
        orders._start = held.append  # nothing works yet
        orders.look(self.host, "apps/board", self.mount)
        orders.look(self.host, "apps/board", self.mount)
        self.assertEqual(len(held), 1)
        orders._start = lambda work: work()
        held[0]()
        self.assertEqual([task[1] for task in self.chat.tasks], ["one", "two"])

    def test_an_app_has_a_number_of_runs_an_hour_and_what_is_over_waits(self):
        wanted = [{"id": str(number), "prompt": "x"} for number in range(MAX_AN_HOUR + 2)]
        self.app(wanted).look(self.host, "apps/board", self.mount)
        self.assertEqual(len(self.chat.tasks), MAX_AN_HOUR)
        self.now[0] += 3601
        self.orders.look(self.host, "apps/board", self.mount)
        self.assertEqual(len(self.chat.tasks), MAX_AN_HOUR + 2)

    def test_what_would_fail_silently_is_noted(self):
        self.app([{"id": "a", "prompt": "x"}], FakeChat(breaks=True))
        self.cli.call = lambda args, stdin="": SimpleNamespace(returncode=2, stderr="Error: no such card", stdout="")
        self.orders.look(self.host, "apps/board", self.mount)
        self.assertEqual([(note[1], note[2]) for note in self.notes], [("info", "run"), ("error", "run"), ("error", "onResult")])
        self.assertIn("no such card", self.notes[-1][3])
        self.cli.json = lambda args: (_ for _ in ()).throw(ValueError("not JSON"))
        self.orders.look(self.host, "apps/board", self.mount)
        self.assertEqual((self.notes[-1][1], self.notes[-1][2]), ("error", "onTick"))

    def test_what_is_no_order_and_an_app_that_orders_nothing_start_nothing(self):
        self.app([{"id": "", "prompt": "x"}, {"id": "a"}, "nonsense"]).look(self.host, "apps/board", self.mount)
        self.app([{"id": "a", "prompt": "x"}], tick=()).look(self.host, "apps/board", self.mount)
        self.assertEqual(self.chat.tasks, [])


class TestContract(unittest.TestCase):
    def skill(self, folder, more):
        skill = Path(folder)
        (skill / "pages").mkdir()
        (skill / "app.json").write_text(json.dumps({"name": "notes", "cli": ["python", "notes.py"], "static": "pages", **more}))
        return skill

    def test_the_contract_names_the_commands_of_the_lifecycle(self):
        with tempfile.TemporaryDirectory() as folder:
            app = load(self.skill(folder, {"lifecycle": {"onTick": ["tick"], "onResult": ["result", "{id}"]}}))
            self.assertEqual((app.on_tick, app.on_result, app.extra), (("tick",), ("result", "{id}"), {}))

    def test_a_helper_is_a_subagent_of_the_app_with_what_it_is_told_before_its_task(self):
        with tempfile.TemporaryDirectory() as folder:
            skill = self.skill(folder, {"chat": {"subagents": "agents", "tools": ["WebSearch"]}})
            (skill / "agents").mkdir()
            (skill / "agents" / "note-worker.md").write_text("---\nname: note-worker\ndescription: Writes.\ntools: Bash, WebFetch\n---\nWrite the note.\n")
            chat = helper_chat(load(skill), skill, Pool(), "note-worker")
            self.assertIn("Write the note.", chat._preamble())
            self.assertEqual(chat._preamble(), "Write the note.\n\n")  # its role is what the skill defines, nothing around it
            command = " ".join(chat._agents["claude"].command("", ""))
            self.assertIn("Read Glob Grep WebSearch WebFetch", command)
            self.assertNotIn("Bash", command)
            with self.assertRaisesRegex(HostError, "no subagent"):
                helper_chat(load(skill), skill, Pool(), "nobody")


if __name__ == "__main__":
    unittest.main()
