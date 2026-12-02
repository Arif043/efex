"""How an app logs: its scripts call a function, the host collects what they logged under the app's name."""
import contextlib
import io
import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from host import load
from host.cli import Cli
from host.host import Host, Mounted
from host.logs import SDK, Spool

SCRIPT = """import sys
from aioskit import log
log.warning("The token ends soon.")
log.debug("asked Telegram", source="telegram")
print("Error: no store", file=sys.stderr)
sys.exit(2)
"""


class TestLogs(unittest.TestCase):
    def setUp(self):
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.spool = Spool(self.folder / "logs" / "post.jsonl")

    def app(self):
        (self.folder / "post.py").write_text(SCRIPT)
        (self.folder / "app.json").write_text('{"name": "post", "cli": ["python", "post.py"], "static": "pages"}')
        return load(self.folder)

    def test_what_a_script_logs_in_a_command_of_the_host_is_taken_and_is_not_its_error_text(self):
        done = Cli(self.app(), self.folder, env=self.spool.env).call(["events"])
        self.assertEqual((done.returncode, done.stderr), (2, "Error: no store\n"))
        self.assertEqual(self.spool.taken(), [{"level": "warning", "source": "post", "text": "The token ends soon."},
                                              {"level": "debug", "source": "telegram", "text": "asked Telegram"}])
        self.assertEqual(self.spool.taken(), [])  # taken once

    def test_the_host_notes_it_under_the_name_the_app_is_mounted_with_after_every_command(self):
        noted = []
        cli = Cli(self.app(), self.folder, env=self.spool.env)
        mount = Mounted(None, cli, None, None, "post-privat", logs=self.spool)
        host = Host("", {"": mount}, None, pump=SimpleNamespace(noted=lambda *told: noted.append(told)))
        cli.after = lambda: host.heard(mount)
        cli.call(["events"])
        self.assertEqual(noted[0], ("post-privat", "warning", "post", "The token ends soon."))

    def test_an_exception_nobody_caught_goes_to_the_record_without_the_script_asking_for_it(self):
        (self.folder / "post.py").write_text("raise ValueError('no token')\n")
        (self.folder / "app.json").write_text('{"name": "post", "cli": ["python", "post.py"], "static": "pages"}')
        done = Cli(load(self.folder), self.folder, env=self.spool.env).call(["listen"])
        (entry,) = self.spool.taken()
        self.assertEqual((entry["level"], entry["source"], entry["text"].splitlines()[-1]), ("error", "post", "ValueError: no token"))
        self.assertIn("ValueError: no token", done.stderr)  # and is shown as always

    def test_a_command_of_a_page_that_fails_is_noted(self):
        from host.api import handle
        from host.core import Request
        noted = []
        host = SimpleNamespace(note=lambda *told: noted.append(told), settled=lambda: None, wake=lambda mount: None)
        (self.folder / "app.json").write_text('{"name": "post", "cli": ["python", "post.py"], "static": "pages", '
                                              '"commands": ["send"], "routes": [{"get": "inbox", "run": ["inbox"]}]}')
        (self.folder / "post.py").write_text("import sys\nprint('Error: no store', file=sys.stderr)\nsys.exit(2)\n")
        mount = SimpleNamespace(app=load(self.folder), cli=Cli(load(self.folder), self.folder), name="post")
        handle(host, mount, Request("POST", "run", {}, {}, io.BytesIO(), 0, lambda: {"command": "send"}, False))
        with self.assertRaises(Exception):
            handle(host, mount, Request("GET", "inbox", {}, {}, io.BytesIO(), 0, dict, False))
        self.assertEqual(noted, [("post", "error", "send", "Error: no store"), ("post", "error", "inbox", "no store")])

    def test_a_line_that_is_no_entry_is_left_out(self):
        (self.folder / "logs" / "post.jsonl").write_text('not json\n{"level": "loud", "text": "odd"}\n{"text": "no level"}\n')
        self.assertEqual(self.spool.taken(), [{"level": "info", "source": "log", "text": "odd"}])

    def test_without_a_host_a_script_logs_to_standard_error(self):
        sys.path.insert(0, str(SDK))
        self.addCleanup(sys.path.remove, str(SDK))
        from aioskit import log
        with mock.patch.dict(os.environ), contextlib.redirect_stderr(io.StringIO()) as printed:
            os.environ.pop("AIOS_LOG", None)
            log.error("no store")
        self.assertEqual(printed.getvalue(), "[error] no store\n")


if __name__ == "__main__":
    unittest.main()
