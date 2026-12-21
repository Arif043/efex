"""Widgets: an app names small views of itself in its contract, the host hands on only what their template
knows, and the workspace offers its inbox as one."""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "scripts"))
sys.path.insert(0, str(HOME / "lib"))

import efex  # noqa: E402
from desk import Desk, Inbox  # noqa: E402
from host import HostError, load  # noqa: E402
from host.widgets import listed, shaped  # noqa: E402

WIDGETS = [{"name": "due", "title": {"en": "Due", "de": "Fällig"}, "template": "list", "sizes": ["medium", "large"], "run": ["due", "--n={n=3}"]},
           {"name": "total", "template": "number", "run": ["total"]}]
CONTRACT = {"name": "notes", "title": "Notes", "cli": ["python", "notes.py"], "static": "pages", "widgets": WIDGETS}


class TestContract(unittest.TestCase):
    def setUp(self):
        self.skill = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (self.skill / "pages").mkdir()

    def load(self, widgets):
        (self.skill / "app.json").write_text(json.dumps({**CONTRACT, "widgets": widgets}))
        return load(self.skill)

    def test_widgets_are_read_and_listed_for_a_page_with_their_first_size_where_none_is_named(self):
        app = self.load(WIDGETS)
        self.assertEqual(listed(app), [{"name": "due", "title": {"en": "Due", "de": "Fällig"}, "template": "list", "sizes": ["medium", "large"]},
                                       {"name": "total", "title": "total", "template": "number", "sizes": ["small"]}])
        self.assertEqual(app.widgets[0].run, ("due", "--n={n=3}"))
        self.assertEqual(listed(self.load([])), [])

    def test_defects_are_named(self):
        for bad, word in (([{"name": "x", "template": "chart", "run": ["x"]}], "template"), ([{"name": "X", "template": "list", "run": ["x"]}], "lower case"),
                          ([{"name": "x", "template": "list"}], "run"), ([{"name": "x", "template": "list", "sizes": ["huge"], "run": ["x"]}], "sizes"),
                          ([WIDGETS[1], WIDGETS[1]], "two widgets")):
            with self.subTest(word), self.assertRaisesRegex(HostError, word):
                self.load(bad)


class TestShaped(unittest.TestCase):
    def test_a_number_keeps_only_what_its_template_knows_each_as_text(self):
        said = shaped("number", {"value": 12, "label": "open leads", "detail": ["no"], "open": "leads", "script": "<b>x</b>"})
        self.assertEqual(said, {"value": "12", "label": "open leads", "detail": "", "open": "leads"})
        with self.assertRaisesRegex(HostError, "object"):
            shaped("number", [12])

    def test_a_list_is_cut_and_a_place_never_leads_out_of_its_app(self):
        items = [{"title": f"Line {n}", "open": place} for n, place in enumerate(["c/1", "/etc", "https://x.org", "../crm", "a/../b", ""])]
        said = shaped("list", {"items": [*items, {"detail": "no title"}, "bare", *items, *items], "more": True})
        self.assertEqual(len(said["items"]), 8)
        self.assertEqual([item["open"] for item in said["items"][:6]], ["c/1", "", "", "", "", ""])
        self.assertEqual((said["more"], said["empty"]), (0, ""))
        self.assertEqual(shaped("list", {"items": "none", "more": 4}), {"items": [], "more": 4, "empty": "", "open": ""})


class TestInboxWidget(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve() / "root"
        self.cli("init")

    def cli(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(efex.main(["--root", str(self.root), *args]), 0)
        return out.getvalue()

    def test_the_workspace_offers_its_inbox_newest_first(self):
        widgets = json.loads(self.cli("view", "apps"))["widgets"]
        self.assertEqual([(widget["name"], widget["template"]) for widget in widgets], [("inbox", "list")])
        self.assertEqual(json.loads(self.cli("view", "widget-inbox"))["items"], [])
        inbox = Inbox(Desk(self.root))
        for number in range(7):
            inbox.add("permission", "notes", f"Question {number}", "")
        said = json.loads(self.cli("view", "widget-inbox"))
        self.assertEqual(([item["title"] for item in said["items"]], said["more"], said["items"][0]["open"]),
                         (["Question 6", "Question 5", "Question 4", "Question 3", "Question 2"], 2, "_inbox"))


if __name__ == "__main__":
    unittest.main()
