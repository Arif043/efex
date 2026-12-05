"""How an app logs: it is handed a file when it comes into a host and appends its entries there; the host collects
them under the app's name."""
import io
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from host import load
from host.cli import Cli
from host.host import Host, Mounted
from host.logs import Spool
from host.run import _subscribed

# An app as it logs without knowing a host: it keeps the file it was handed, and appends to it or prints.
SCRIPT = """import json, sys
from pathlib import Path
kept = Path(__file__).with_name("log-file")
if sys.argv[1] == "subscribe":
    kept.write_text(sys.argv[2].removeprefix("--log="))
    sys.exit(0)
def say(level, text, source="post"):
    entry = {"level": level, "source": source, "text": text}
    if kept.exists():
        with open(kept.read_text(), "a") as file:
            file.write(json.dumps(entry) + "\\n")
    else:
        print(f"[{level}] {text}", file=sys.stderr)
say("warning", "The token ends soon.")
say("debug", "asked Telegram", "telegram")
print("Error: no store", file=sys.stderr)
sys.exit(2)
"""
CONTRACT = '{"name": "post", "cli": ["python", "post.py"], "static": "pages", "lifecycle": {"onMounted": ["subscribe", "--log={log}"]}}'


class TestLogs(unittest.TestCase):
    def setUp(self):
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.spool = Spool(self.folder / "logs" / "post.jsonl")

    def app(self):
        (self.folder / "post.py").write_text(SCRIPT)
        (self.folder / "app.json").write_text(CONTRACT)
        return load(self.folder)

    def mounted(self):
        """The app in a host: it was told where to write."""
        cli = Cli(self.app(), self.folder, env=self.spool.env)
        mount = Mounted(cli._app, cli, None, None, "post-privat", logs=self.spool)
        _subscribed(SimpleNamespace(note=lambda *told: None, public="", wake_key="k", told={}), "http://127.0.0.1:1", "apps/post", mount, True)
        return mount

    def test_an_app_without_a_host_says_it_on_standard_error(self):
        done = Cli(self.app(), self.folder).call(["events"])
        self.assertEqual(done.stderr, "[warning] The token ends soon.\n[debug] asked Telegram\nError: no store\n")
        self.assertEqual(self.spool.taken(), [])

    def test_what_an_app_logs_goes_to_the_file_it_was_handed_also_from_a_command_somebody_else_started(self):
        self.mounted()
        done = Cli(load(self.folder), self.folder).call(["events"])  # not started by the host: no $AIOS_LOG
        self.assertEqual((done.returncode, done.stderr), (2, "Error: no store\n"))
        self.assertEqual(self.spool.taken(), [{"level": "warning", "source": "post", "text": "The token ends soon."},
                                              {"level": "debug", "source": "telegram", "text": "asked Telegram"}])
        self.assertEqual(self.spool.taken(), [])  # taken once

    def test_the_host_notes_it_under_the_name_the_app_is_mounted_with_after_every_command(self):
        noted, mount = [], self.mounted()
        host = Host("", {"": mount}, None, pump=SimpleNamespace(noted=lambda *told: noted.append(told)))
        mount.cli.after = lambda: host.heard(mount)
        mount.cli.call(["events"])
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


if __name__ == "__main__":
    unittest.main()
