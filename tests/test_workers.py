"""The host: the command an app keeps running beside the host starts and ends with it."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of aios: host
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from host import Cli, load
from host.workers import Workers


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

    def test_an_app_names_its_worker_in_the_contract(self):
        self.assertEqual(self.mount(worker=["listen", "--quiet"]).app.worker, ("listen", "--quiet"))
        self.assertEqual(self.mount().app.worker, ())

    def test_workers_start_with_the_host_and_end_with_it(self):
        started = []
        with_worker, without = self.mount(worker=["listen"]), self.mount()
        workers = Workers({"a": with_worker, "b": without}, lambda command, **given: started.append(FakeProcess(command)) or started[-1])
        workers.started()
        self.assertEqual(len(started), 1)
        self.assertEqual(started[0].command[-3:], ["--dir", str(with_worker.app.folder / "work"), "listen"])
        workers.stop()
        self.assertEqual(started[0].ended, ["terminate", "wait"])

    def test_an_app_that_comes_or_goes_while_the_host_runs_takes_its_worker_along(self):
        started = []
        workers = Workers({}, lambda command, **given: started.append(FakeProcess(command)) or started[-1])
        workers.start("apps/a", self.mount(worker=["listen"]))
        workers.start("apps/b", self.mount(worker=["listen"]))
        workers.end("apps/a")
        workers.end("apps/none")
        self.assertEqual([process.ended for process in started], [["terminate", "wait"], []])
        workers.stop()
        self.assertEqual(started[1].ended, ["terminate", "wait"])

    def test_a_worker_that_cannot_start_stops_nothing(self):
        def broken(command, **given):
            raise OSError("no such program")
        Workers({"a": self.mount(worker=["listen"])}, broken).started().stop()

class TestHeard(unittest.TestCase):
    def test_what_a_worker_prints_and_that_it_ended_are_noted(self):
        class Printing:
            stdout = ["listening\n", "\n", "Telegram: no token\n"]
            def wait(self, seconds): return 2
        notes = []
        Workers({}, note=lambda *told: notes.append(told))._heard("post", Printing())
        self.assertEqual(notes, [("post", "info", "worker", "listening\n"), ("post", "info", "worker", "Telegram: no token\n"),
                                 ("post", "error", "worker", "It ended (exit code 2).")])

    def test_what_a_worker_writes_to_standard_error_is_an_error_and_lines_together_are_one_entry(self):
        notes = []
        Workers({}, note=lambda *told: notes.append(told))._faults("post", ["Traceback (most recent call last):\n", "ValueError: no token\n"])
        self.assertEqual(notes, [("post", "error", "worker", "Traceback (most recent call last):\nValueError: no token")])
