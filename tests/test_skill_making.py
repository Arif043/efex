"""'new-skill' writes a skill that runs and passes its own check; 'skill-check' names what is wrong with one."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from test_efex import EfexBase
from test_host import load_from, CONTRACT

import skill_making  # noqa: E402
from findings import BAD, OPEN  # noqa: E402
from host import Cli, HostError, load  # noqa: E402
from host.finding import found  # noqa: E402
from root import Root, RootError  # noqa: E402


class TestNames(unittest.TestCase):
    def test_a_name_is_made_from_the_title(self):
        self.assertEqual([skill_making.named(title) for title in ("Reading list", "Aufträge & Größen", "Müşteri")], ["reading-list", "auftraege-groessen", "muesteri"])
        with self.assertRaises(RootError):
            skill_making.named("2026")


class TestNewSkill(EfexBase):
    def setUp(self):
        super().setUp()
        self.new = Path(self.enterContext(tempfile.TemporaryDirectory())) / "reading"
        code, self.said, error = self.run_cli("new-skill", "Reading list", "--to", str(self.new))
        self.assertEqual(code, 0, error)

    def states(self):
        return {one.what: one.state for one in skill_making.looked(Root(self.root), str(self.new))}

    def test_nothing_is_left_to_be_filled_in(self):
        for file in (path for path in self.new.rglob("*") if path.is_file()):
            self.assertNotRegex(file.read_text(), r"\{\{(name|title|description|ENV)", str(file))

    def test_its_own_tests_pass(self):
        done = subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", str(self.new / "tests")], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)

    def test_a_workspace_takes_it_in_and_the_check_finds_nothing_wrong(self):
        self.assertNotIn(BAD, self.states().values())
        self.run_cli("init")
        self.assertEqual(self.run_cli("add", str(self.new))[0], 0)
        self.assertEqual(self.run_cli("backup")[0], 0)

    def test_the_search_of_the_app_is_read_through_its_contract(self):
        app = load(self.new)
        cli = Cli(app, self.root)
        cli.call(["add", "--title=The Trial"])
        self.assertEqual(found(app, cli, "trial"), [{"title": "The Trial", "detail": "#1", "open": "e/1"}])

    def test_what_is_wrong_is_named(self):
        contract = json.loads((self.new / "app.json").read_text())
        for field, value, what, state in (("events", {"read": ["check"]}, "Events", BAD), ("backup", None, "Backup", OPEN), ("search", None, "Search", OPEN),
                                          ("check", {"run": ["nothing"]}, "Check", BAD), ("frontend", {"module": "js/gone.js"}, "Page", BAD), ("cli", None, "app.json", BAD)):
            with self.subTest(field):
                (self.new / "app.json").write_text(json.dumps({key: given for key, given in {**contract, field: value}.items() if given is not None}))
                self.assertEqual(self.states()[what], state)
        (self.new / "app.json").write_text(json.dumps(contract))
        (self.new / "SKILL.md").write_text("# no head")
        self.assertEqual(self.states()["SKILL.md"], BAD)

    def test_a_folder_that_holds_something_is_left_alone(self):
        self.assertIn("not empty", self.run_cli("new-skill", "Other", "--to", str(self.new))[2])
        self.assertIn("written into code", self.run_cli("new-skill", 'A "quoted" one', "--name", "one", "--to", str(self.new / "one"))[2])


class TestSearchField(unittest.TestCase):
    def test_the_words_go_inside_an_option(self):
        self.assertEqual(load_from(self, {**CONTRACT, "search": ["find", "--text={text}"]}).search, ("find", "--text={text}"))
        for bad in (["find", "{text}"], ["find"], "find", []):
            with self.assertRaisesRegex(HostError, "search"):
                load_from(self, {**CONTRACT, "search": bad})
