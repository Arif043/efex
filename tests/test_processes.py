"""The host: what runs beside it for its apps is listed with what it takes of the computer, an administrator ends
a process, and a worker is started again."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from host import Host, HostError, Transcriber
from host.agents import AgentChat, Pool
from host.agents.fakes import FakeProcess, StayingAgent
from host.orders import Orders
from host.processes import Meter, Processes, family, from_proc, from_ps, taken
from host.workers import Workers

try:
    from host import testing
except ImportError:
    testing = None

MB = 1024 * 1024


class Asked:
    """A ps that answers what it is told, as the process the host starts for it."""
    pid = 99

    def __init__(self, said):
        self.said = said

    def communicate(self, timeout=None):
        return self.said, ""


class TestMeasure(unittest.TestCase):
    def test_ps_is_read_as_parent_processor_time_and_memory_and_leaves_itself_out(self):
        said = "    1     0  10368 109:43.58\n  412     1   2048 1-02:03:04\n   99   412    512   0:00.01\nnot a process\n"
        self.assertEqual(from_ps(lambda command, **given: Asked(said)),
                         {1: (0, 6583.58, 10368 * 1024), 412: (1, 93784.0, 2048 * 1024)})

    def test_proc_is_read_where_a_computer_has_it_also_for_a_name_with_spaces(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        ticks, page = os.sysconf("SC_CLK_TCK"), os.sysconf("SC_PAGE_SIZE")
        rest = ["S", "7", *["0"] * 9, str(3 * ticks), str(ticks), *["0"] * 8, "3"]  # state, parent … utime, stime … rss
        for name in ("42", "self", "43"):
            (folder / name).mkdir()
        (folder / "42" / "stat").write_text(f"42 (node (worker) x) {' '.join(rest)} 0 0\n")
        (folder / "43" / "stat").write_text("gone")
        self.assertEqual(from_proc(folder), {42: (7, 4.0, 3 * page)})

    def test_a_process_is_counted_with_everything_it_started(self):
        measure = {1: (0, 1.0, MB), 10: (1, 20.0, 2 * MB), 11: (10, 5.5, 3 * MB), 12: (11, 0.0, MB), 20: (1, 9.0, MB)}
        self.assertEqual(sorted(family(measure, 10)), [10, 11, 12])
        self.assertEqual(taken(measure, 10), {"cpu": 25.5, "memory": 6 * MB, "processes": 3})
        self.assertEqual(taken(measure, 10, alone=True), {"cpu": 20.0, "memory": 2 * MB, "processes": 1})
        self.assertEqual((taken(measure, 77), taken(None, 10), taken(measure, None)), ({}, {}, {}))

    def test_the_processor_is_measured_between_two_looks(self):
        now, reads, paused = [100.0], [{5: (1, 10.0, MB)}, {5: (1, 10.25, MB)}, {5: (1, 12.25, 2 * MB), 6: (5, 0.5, MB)}], []

        def pause(seconds):
            paused.append(seconds)
            now[0] += seconds

        meter = Meter(lambda: reads.pop(0), lambda: now[0], pause, first=0.25)
        self.assertEqual(meter.looked()[5], (1, 100.0, MB))  # nothing read before: a short span of its own
        self.assertEqual(paused, [0.25])
        self.assertEqual(len(reads), 1, "a second look within a second shares the measure")
        self.assertEqual(meter.looked()[5], (1, 100.0, MB))
        now[0] += 4
        self.assertEqual(meter.looked(), {5: (1, 50.0, 2 * MB), 6: (5, 0.0, MB)})  # two seconds of work in four; a new process counts from now

    def test_a_computer_that_cannot_be_asked_gives_no_measure(self):
        def broken():
            raise OSError("no ps here")
        self.assertIsNone(Meter(broken, pause=lambda seconds: None).looked())
        self.assertIsNone(Meter(dict, pause=lambda seconds: None).looked())


class Worker:
    """A worker as the host started it."""
    def __init__(self, pid):
        self.pid, self.code, self.ended = pid, None, []

    def poll(self):
        return self.code

    def terminate(self):
        self.ended.append("terminate")
        self.code = -15

    def wait(self, seconds):
        pass


class FakeCli:
    def __init__(self, wanted=()):
        self.wanted, self.results = list(wanted), []

    def command(self, args):
        return ["post", *args]

    def environment(self):
        return {}

    def json(self, args):
        return {"runs": list(self.wanted)}

    def call(self, args, stdin=""):
        self.results.append(json.loads(stdin))
        self.wanted = []
        return SimpleNamespace(returncode=0, stderr="", stdout="")


class ProcessesBase(unittest.TestCase):
    """A host with two apps: "post", which keeps a worker running and whose agent stays, and "quiet", which has neither."""

    def setUp(self):
        self.started, self.spawned, self.notes, self.pids = [], [], [], iter(range(500, 600))
        self.lines = ["say hello\n", "end\n", "say again\n", "end\n"]
        chat = AgentChat([StayingAgent()], Pool(), Path.cwd(), spawn=self.spawn)
        self.post = SimpleNamespace(app=SimpleNamespace(workers={"listen": ("listen", "--quiet")}, title="Post", on_tick=("tick",), on_result=("result", "{id}")),
                                    cli=FakeCli(), chat=chat, name="post", helper=None)
        quiet = SimpleNamespace(app=SimpleNamespace(workers={}, title="Quiet", on_tick=(), on_result=()), cli=FakeCli(),
                                chat=AgentChat([StayingAgent()], Pool(), Path.cwd(), spawn=self.spawn), name="quiet", helper=None)
        mounts = {"apps/post": self.post, "apps/quiet": quiet}
        workers = Workers(mounts, lambda command, **given: self.started.append(Worker(300 + len(self.started))) or self.started[-1],
                          note=lambda *told: self.notes.append(told)).started()
        self.orders = Orders(start=lambda work: self.work.append(work))
        self.work = []
        self.host = SimpleNamespace(mounts=mounts, workers=workers, orders=self.orders, note=lambda *told: self.notes.append(told),
                                    wake=lambda mount: None)
        # what the computer says of them: the host 1, the worker 300 with a child, the agents from 500 on
        self.measure = {1: (0, 2.0, 80 * MB), 300: (1, 1.5, 20 * MB), 301: (300, 0.5, 10 * MB), 500: (1, 40.0, 200 * MB)}
        self.processes = Processes(self.host, SimpleNamespace(looked=lambda: self.measure), clock=lambda: 1000.0, pid=1)

    def spawn(self, command, **given):
        process = FakeProcess(self.lines)
        process.pid = next(self.pids)
        self.spawned.append(process)
        return process

    def listed(self, prefix="apps/post"):
        return next((app["processes"] for app in self.processes.listed()["apps"] if app["prefix"] == prefix), None)


class TestListed(ProcessesBase):
    def test_a_worker_is_listed_with_what_it_takes_and_an_app_with_nothing_running_is_left_out(self):
        shown = self.processes.listed()
        self.assertEqual([app["prefix"] for app in shown["apps"]], ["apps/post"])
        (worker,) = shown["apps"][0]["processes"]
        self.assertEqual({key: worker[key] for key in ("kind", "name", "state", "command", "pid", "cpu", "memory", "processes")},
                         {"kind": "worker", "name": "listen", "state": "running", "command": "listen --quiet", "pid": 300, "cpu": 2.0, "memory": 30 * MB, "processes": 2})
        self.assertEqual((shown["apps"][0]["title"], shown["apps"][0]["waiting"], shown["measured"]), ("Post", 0, True))

    def test_the_host_is_shown_alone_and_with_everything_it_started(self):
        host = self.processes.listed()["host"]
        self.assertEqual((host["pid"], host["began"], host["cpu"], host["memory"]), (1, 1000.0, 2.0, 80 * MB))
        self.assertEqual(host["all"], {"cpu": 44.0, "memory": 310 * MB, "processes": 4})

    def test_an_agent_is_listed_while_it_answers_and_while_it_waits_for_the_next_message(self):
        answer = self.post.chat.stream("staying", "Hello", "c-1")
        next(answer)
        (_, agent) = self.listed()
        self.assertEqual({key: agent[key] for key in ("kind", "state", "agent", "label", "chat", "helper", "run", "pid", "cpu", "memory")},
                         {"kind": "agent", "state": "answering", "agent": "staying", "label": "Fake", "chat": "c-1", "helper": "", "run": "",
                          "pid": 500, "cpu": 40.0, "memory": 200 * MB})
        list(answer)
        self.assertEqual([one["state"] for one in self.listed()], ["running", "idle"])

    def test_a_worker_that_ended_by_itself_says_what_it_ended_with(self):
        self.started[0].code = 2
        (worker,) = self.listed()
        self.assertEqual((worker["state"], worker["code"], "pid" in worker), ("ended", 2, False))

    def test_without_a_measure_the_processes_are_listed_without_figures(self):
        self.measure = None
        shown = self.processes.listed()
        self.assertEqual((shown["measured"], "cpu" in shown["apps"][0]["processes"][0], shown["apps"][0]["processes"][0]["pid"]), (False, False, 300))

    def test_a_run_an_app_ordered_shows_as_its_agent_at_work_and_what_waits_is_counted(self):
        self.post.cli.wanted = [{"id": "card-3", "prompt": "Write the offer."}, {"id": "card-4", "prompt": "And the next."}]
        self.orders.look(self.host, "apps/post", self.post)
        self.assertEqual((self.processes.listed()["apps"][0]["waiting"], self.orders.standing("apps/post")["working"]["id"]), (1, "card-3"))


class TestManaged(ProcessesBase):
    def test_a_worker_is_stopped_and_stays_listed_to_be_started_again(self):
        self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "worker"}, "anna"), {"stopped": True})
        self.assertEqual((self.started[0].ended, [one["state"] for one in self.listed()]), (["terminate"], ["stopped"]))
        self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "worker"}, "anna"), {"stopped": False})
        self.assertEqual(self.processes.start({"app": "apps/post"}, "anna"), {"started": True})
        self.assertEqual((len(self.started), self.listed()[0]["pid"]), (2, 301))
        self.assertEqual(self.notes, [("post", "info", "worker listen", "anna stopped it."), ("post", "info", "worker listen", "anna started it.")])

    def test_a_worker_that_runs_is_started_anew(self):
        self.processes.start({"app": "apps/post"}, "anna")
        self.assertEqual((self.started[0].ended, len(self.started)), (["terminate"], 2))

    def test_each_worker_of_an_app_with_several_is_listed_and_managed_by_its_name(self):
        self.post.app.workers = {"listen": ("listen",), "sync": ("sync", "--every=60")}
        self.host.workers.restart("apps/post", self.post)
        self.assertEqual([(one["name"], one["command"], one["state"]) for one in self.listed()],
                         [("listen", "listen", "running"), ("sync", "sync --every=60", "running")])
        with self.assertRaises(HostError) as refused:
            self.processes.stop({"app": "apps/post", "kind": "worker"}, "anna")
        self.assertEqual(str(refused.exception), "Name one of its workers: listen, sync")
        self.assertRaises(HostError, self.processes.start, {"app": "apps/post", "name": "none"}, "anna")
        self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "worker", "name": "sync"}, "anna"), {"stopped": True})
        self.assertEqual([(one["name"], one["state"]) for one in self.listed()], [("listen", "running"), ("sync", "stopped")])
        before = len(self.started)
        self.assertEqual(self.processes.start({"app": "apps/post", "name": "sync"}, "anna"), {"started": True})
        self.assertEqual((len(self.started) - before, [one["state"] for one in self.listed()]), (1, ["running", "running"]))
        self.assertEqual(self.notes[-2:], [("post", "info", "worker sync", "anna stopped it."), ("post", "info", "worker sync", "anna started it.")])

    def test_an_app_without_a_worker_and_an_app_that_is_not_there_are_refused(self):
        self.assertRaises(HostError, self.processes.start, {"app": "apps/quiet"}, "anna")
        self.assertRaises(HostError, self.processes.stop, {"app": "apps/none", "kind": "worker"}, "anna")
        self.assertRaises(HostError, self.processes.stop, {"app": "apps/post", "kind": "everything"}, "anna")

    def test_an_agent_that_waits_loses_its_process_and_its_conversation_goes_on(self):
        list(self.post.chat.stream("staying", "Hello", "c-1"))
        self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "agent", "chat": "c-1"}, "anna"), {"stopped": True})
        self.assertEqual((self.spawned[0].killed, [one["kind"] for one in self.listed()]), (True, ["worker"]))
        self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "agent", "chat": "c-1"}, "anna"), {"stopped": False})
        self.lines = ["id s-1\n", "say again\n", "end\n"]
        said = [event.text for event in self.post.chat.stream("staying", "And now?", "c-1") if event.kind == "text"]
        self.assertEqual((said, len(self.spawned)), (["again"], 2))  # a new process, the same conversation

    def test_an_agent_that_answers_stops_answering(self):
        answer = self.post.chat.stream("staying", "Hello", "c-1")
        next(answer)
        self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "agent", "chat": "c-1"}, "anna"), {"stopped": True})
        self.assertTrue(self.spawned[0].killed)
        self.assertEqual(self.notes[-1], ("post", "info", "agent", "anna ended the agent of the chat c-1."))
        answer.close()

    def test_a_run_that_is_stopped_is_reported_to_its_app_as_failed(self):
        self.post.cli.wanted = [{"id": "card-3", "prompt": "Write the offer."}]
        self.orders.look(self.host, "apps/post", self.post)
        stream = self.post.chat.stream

        def stopped_midway(*told):  # the administrator stops it after its first words
            for event in stream(*told):
                yield event
                if event.kind == "text":
                    self.assertEqual(self.listed()[1]["run"], "card-3")
                    self.assertEqual(self.processes.stop({"app": "apps/post", "kind": "agent", "chat": "order-card-3"}, "anna"), {"stopped": True})

        self.post.chat.stream = stopped_midway
        self.work.pop()()
        self.assertEqual(self.post.cli.results, [{"id": "card-3", "state": "failed", "answer": "hello\n[The run was stopped before it was done.]"}])
        self.assertIn(("post", "info", "run", "card-3: anna stopped it."), self.notes)
        self.assertIsNone(self.orders.standing("apps/post")["working"])


@unittest.skipUnless(testing, "needs FastAPI and uvicorn")
class TestOverHttp(unittest.TestCase):
    def setUp(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.accounts = testing.test_accounts(folder)
        self.accounts.add("ben", "another long phrase")
        self.host = Host(testing.KEY, {}, Transcriber(None), access=testing.test_access(self.accounts))
        self.caller = testing.served(self, self.host, self.accounts)

    def test_only_an_administrator_sees_what_runs(self):
        self.assertEqual(self.caller.call("/processes")[0], 401)
        self.caller.sign_in("ben", "another long phrase")
        status, text, _ = self.caller.call("/processes")
        self.assertEqual((status, json.loads(text)), (403, {"error": "Only an administrator sees what runs."}))
        self.caller.sign_in()
        status, text, _ = self.caller.call("/processes")
        shown = json.loads(text)
        self.assertEqual((status, shown["apps"], shown["host"]["pid"]), (200, [], os.getpid()))

    def test_a_change_comes_from_a_page_of_this_host_and_never_from_an_agent(self):
        self.caller.sign_in()
        named = {"app": "apps/none", "kind": "worker"}
        self.assertEqual(self.caller.call("/processes/stop", named, origin=False)[0], 401)
        self.assertEqual(self.caller.call("/processes/stop", named, headers={"X-Host-Token": testing.KEY}, origin=False)[0], 403)
        status, text, _ = self.caller.call("/processes/stop", named)
        self.assertEqual((status, json.loads(text)), (400, {"error": "No such app"}))
        self.assertEqual(self.caller.call("/processes/start", named)[0], 400)


if __name__ == "__main__":
    unittest.main()
