"""The host: the command an app keeps running beside the host starts and ends with it."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from host import Cli, load
from host.contract import HostError
from host.workers import Workers, source


class FakeProcess:
    def __init__(self, command):
        self.command, self.ended = command, []

    def terminate(self):
        self.ended.append("terminate")

    def wait(self, seconds):
        self.ended.append("wait")


class TestWorkers(unittest.TestCase):
    def mount(self, **more):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (folder / "app.json").write_text(json.dumps({"name": "post", "cli": ["post"], "static": "pages",
                                                     "workdir": {"option": "--dir"}, **more}))
        app = load(folder)
        return SimpleNamespace(app=app, cli=Cli(app, folder / "work"), name="notes")

    def test_an_app_names_its_workers_in_the_contract_each_by_a_name_of_its_own(self):
        self.assertEqual(self.mount(workers={"listen": ["listen", "--quiet"]}).app.workers, {"listen": ("listen", "--quiet")})
        self.assertEqual(self.mount().app.workers, {})
        named = self.mount(workers={"listen": ["listen", "--quiet"], "sync": ["sync", "--every=60"]}).app.workers
        self.assertEqual(named, {"listen": ("listen", "--quiet"), "sync": ("sync", "--every=60")})
        self.assertEqual(list(named), ["listen", "sync"], "in the order the app names them")

    def test_workers_that_are_named_wrongly_are_refused_with_what_is_expected(self):
        for wrong in ({"Listen": ["listen"]}, {"listen": []}, {"listen": "listen"}, [["listen"]]):
            with self.assertRaises(HostError) as refused:
                self.mount(workers=wrong)
            self.assertIn("'workers' maps a name in lower case", str(refused.exception))

    def test_a_worker_named_the_old_way_is_refused_with_where_it_goes_now(self):
        for old in ({"worker": ["listen"]}, {"worker": ["listen"], "workers": {"sync": ["sync"]}}, {"worker": []}):
            with self.assertRaises(HostError) as refused:
                self.mount(**old)
            self.assertIn("'worker' is gone. Name the command under 'workers'", str(refused.exception))

    def test_every_worker_of_an_app_starts_and_ends_with_it_and_one_is_ended_and_started_alone(self):
        started = []
        mount = self.mount(workers={"listen": ["listen"], "sync": ["sync"]})
        workers = Workers({"apps/a": mount}, lambda command, **given: started.append(FakeProcess(command)) or started[-1]).started()
        self.assertEqual([process.command[-1] for process in started], ["listen", "sync"])
        self.assertEqual(sorted(workers.listed()["apps/a"]), ["listen", "sync"])
        workers.end("apps/a", "sync")
        self.assertEqual(([process.ended for process in started], list(workers.listed()["apps/a"])), ([[], ["terminate", "wait"]], ["listen"]))
        workers.start("apps/a", mount)  # what runs already is left as it is
        self.assertEqual([process.command[-1] for process in started], ["listen", "sync", "sync"])
        workers.restart("apps/a", mount, "listen")
        self.assertEqual((started[0].ended, [process.command[-1] for process in started][3:]), (["terminate", "wait"], ["listen"]))
        workers.end("apps/a")
        self.assertEqual(workers.listed(), {})

    def test_workers_start_with_the_host_and_end_with_it(self):
        started = []
        with_worker, without = self.mount(workers={"listen": ["listen"]}), self.mount()
        workers = Workers({"a": with_worker, "b": without}, lambda command, **given: started.append(FakeProcess(command)) or started[-1])
        workers.started()
        self.assertEqual(len(started), 1)
        self.assertEqual(started[0].command[-3:], ["--dir", str(with_worker.app.folder / "work"), "listen"])
        workers.stop()
        self.assertEqual(started[0].ended, ["terminate", "wait"])

    def test_an_app_that_comes_or_goes_while_the_host_runs_takes_its_worker_along(self):
        started = []
        workers = Workers({}, lambda command, **given: started.append(FakeProcess(command)) or started[-1])
        workers.start("apps/a", self.mount(workers={"listen": ["listen"]}))
        workers.start("apps/b", self.mount(workers={"listen": ["listen"]}))
        workers.end("apps/a")
        workers.end("apps/none")
        self.assertEqual([process.ended for process in started], [["terminate", "wait"], []])
        workers.stop()
        self.assertEqual(started[1].ended, ["terminate", "wait"])

    def test_a_worker_that_cannot_start_stops_nothing(self):
        def broken(command, **given):
            raise OSError("no such program")
        Workers({"a": self.mount(workers={"listen": ["listen"]})}, broken).started().stop()

class TestHeard(unittest.TestCase):
    def test_what_a_worker_prints_and_that_it_ended_are_noted(self):
        class Printing:
            stdout = ["listening\n", "\n", "Telegram: no token\n"]
            def wait(self, seconds): return 2
        notes = []
        Workers({}, note=lambda *told: notes.append(told))._heard("post", source("listen"), Printing())
        self.assertEqual(notes, [("post", "info", "worker listen", "listening\n"), ("post", "info", "worker listen", "Telegram: no token\n"),
                                 ("post", "error", "worker listen", "It ended (exit code 2).")])

    def test_what_a_worker_writes_to_standard_error_is_an_error_and_lines_together_are_one_entry(self):
        notes = []
        Workers({}, note=lambda *told: notes.append(told))._faults("post", source("listen"), ["Traceback (most recent call last):\n", "ValueError: no token\n"])
        self.assertEqual(notes, [("post", "error", "worker listen", "Traceback (most recent call last):\nValueError: no token")])
