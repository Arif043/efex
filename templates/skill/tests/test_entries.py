"""What {{title}} promises, tried through its command line as people, agents and a workspace use it.
Run: python3 -m unittest discover -s tests"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "{{name}}.py"


class TestEntries(unittest.TestCase):
    def setUp(self):
        held = tempfile.TemporaryDirectory()
        self.addCleanup(held.cleanup)
        self.at = Path(held.name)

    def run_it(self, *args, ends=0, store="store"):
        done = subprocess.run([sys.executable, str(SCRIPT), "--root", str(self.at / store), *args], capture_output=True, text=True)
        self.assertEqual(done.returncode, ends, done.stderr or done.stdout)
        return done.stdout or done.stderr

    def titles(self, **where):
        return [entry["title"] for entry in json.loads(self.run_it("view", "entries", **where))["entries"]]

    def test_what_is_open_stands_before_what_is_done(self):
        self.run_it("add", "--title=First")
        self.run_it("add", "--title=Second")
        self.run_it("done", "2")
        self.assertEqual(self.titles(), ["First", "Second"])
        self.run_it("reopen", "2")
        self.assertEqual(self.titles(), ["Second", "First"])

    def test_an_entry_needs_a_title_and_a_number_that_is_there(self):
        self.assertIn("needs a title", self.run_it("add", "--title= ", ends=2))
        self.assertIn("no entry 7", self.run_it("done", "7", ends=2))

    def test_the_search_finds_by_words_and_says_where_an_entry_opens(self):
        self.run_it("add", "--title=Call the printer")
        found = json.loads(self.run_it("search", "--text=PRINTER"))["items"]
        self.assertEqual(found, [{"title": "Call the printer", "detail": "#1", "open": "e/1"}])

    def test_every_event_is_told_once(self):
        self.run_it("add", "--title=First")
        told = json.loads(self.run_it("events"))
        self.assertEqual([event["type"] for event in told["events"]], ["entry.added"])
        self.assertEqual(json.loads(self.run_it("events", f"--since={told['cursor']}"))["events"], [])

    def test_a_long_title_is_open_work(self):
        self.assertIn("Nothing is open", self.run_it("check"))
        self.run_it("add", f"--title={'long ' * 30}")
        self.assertIn("OPEN 1", self.run_it("check", ends=1))

    def test_a_backup_brings_everything_back(self):
        copy = self.at / "copy"
        copy.mkdir()
        self.run_it("add", "--title=First")
        self.run_it("backup", f"--to={copy}")
        self.run_it("remove", "1")
        self.run_it("restore", f"--from={copy}")
        self.assertEqual(self.titles(), ["First"])


if __name__ == "__main__":
    unittest.main()
