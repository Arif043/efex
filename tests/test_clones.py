"""Several apps of one skill in a root: a clone works in a folder of its own, and both say what they are for."""
import json

from test_aios import CONTRACT, AiosBase

import clones  # noqa: E402
import web  # noqa: E402
from root import Root  # noqa: E402

SETUP = '''import sys, pathlib
if "init" in sys.argv:
    kind = sys.argv[-1].split("=")[1]
    sys.exit("no such kind") if kind == "broken" else pathlib.Path(sys.argv[sys.argv.index("--dir") + 1], "store.txt").write_text(kind)
print("ok")
'''


class TestClones(AiosBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.run_cli("add", str(self.skill), "a")

    def clone(self, *more):
        return self.run_cli("clone", "notes", "--title", "Notizen Privat", "--purpose", "Private Dinge.", *more)

    def apps(self):
        return json.loads((self.root / "aios.json").read_text())["apps"]

    def test_a_clone_stands_beside_its_original_with_a_folder_of_its_own(self):
        self.assertEqual(self.clone("--original-purpose", "Die Firma.")[0], 0)
        first, new = self.apps()
        self.assertEqual((first["purpose"], new), ("Die Firma.", {"name": "notizen-privat", "skill": "_skills/notes", "workdir": "notizen-privat",
                                                                 "title": "Notizen Privat", "purpose": "Private Dinge."}))
        self.assertTrue((self.root / "notizen-privat" / "context").is_symlink())
        self.assertEqual(self.run_cli("check")[:2], (0, "context: ok\nnotes: ok\nnotizen-privat: ok\n"))

    def test_whoever_has_two_of_a_kind_says_what_each_is_for(self):
        self.assertIn("--original-purpose", self.clone()[2])
        self.assertIn("--purpose", self.run_cli("clone", "notes", "--title", "Zwei", "--purpose", " ")[2])
        self.assertEqual(len(self.apps()), 1)
        self.clone("--original-purpose", "Die Firma.")
        text = (self.root / "_agent" / "AGENTS.md").read_text()
        self.assertIn("| `notes` | Notes | **Die Firma.** Keeps notes. | `a` |", text)
        self.assertIn("- notizen-privat: Notizen Privat. **Private Dinge.** Keeps notes.", self.run_cli("context")[1])

    def test_a_clone_of_a_clone_needs_no_purpose_of_the_original_again(self):
        self.clone("--original-purpose", "Die Firma.")
        self.assertEqual(self.run_cli("clone", "notes", "--title", "Drittes", "--purpose", "Der Verein.")[0], 0)
        self.assertEqual([app["name"] for app in self.apps()], ["notes", "drittes", "notizen-privat"])

    def test_no_two_apps_share_a_name_a_title_or_a_folder(self):
        self.clone("--original-purpose", "Die Firma.")
        self.assertIn("is called 'notizen privat' already", self.run_cli("clone", "notes", "--title", "notizen privat", "--purpose", "x")[2])
        other = self.skill.parent / "other"
        other.mkdir()
        (other / "app.json").write_text(json.dumps({**CONTRACT, "name": "other"}))
        self.assertIn("Two apps never share a folder", self.run_cli("add", str(other), "a")[2])
        (self.root / "voll").mkdir()
        (self.root / "voll" / "x").write_text("held")
        self.assertIn("not empty", self.run_cli("clone", "notes", "--title", "Voll", "--purpose", "x")[2])

    def test_the_name_is_made_from_what_people_call_the_app(self):
        self.assertEqual(clones.name_of("CRM Privatkunden", set()), "crm-privatkunden")
        self.assertEqual(clones.name_of("Büro & Straße", set()), "buero-strasse")
        self.assertEqual(clones.name_of("2024", {"app-2024"}), "app-2024-2")
        self.assertEqual(clones.name_of("!!!", set()), "app")
        self.assertLessEqual(len(clones.name_of("x" * 80, {"x" * 28})), 31)

    def test_the_skill_sets_up_the_empty_folder_as_its_contract_says(self):
        skill = self.root / "_skills" / "notes"
        (skill / "notes.py").write_text(SETUP)
        ask = {"kind": {"title": {"en": "Kind", "de": "Art"}, "choices": ["plain", "broken"]}}
        (skill / "app.json").write_text(json.dumps({**CONTRACT, "setup": {"run": ["init", "--kind={kind}"], "ask": ask}}))
        self.assertIn("'kind' must be one of: plain, broken", self.clone("--original-purpose", "x")[2])
        self.assertIn("could not set up its folder: no such kind", self.clone("--original-purpose", "x", "--setup", '{"kind": "broken"}')[2])
        self.assertEqual(((self.root / "notizen-privat").exists(), len(self.apps())), (False, 1))
        self.assertEqual(self.clone("--original-purpose", "x", "--setup", '{"kind": "plain"}')[0], 0)
        self.assertEqual((self.root / "notizen-privat" / "store.txt").read_text(), "plain")
        self.assertEqual(json.loads(self.run_cli("view", "apps")[1])["apps"][0]["setup"], ask)

    def test_describe_changes_what_an_app_is_called_and_what_it_is_for(self):
        self.assertEqual(self.run_cli("describe", "notes", "--title", "Firma", "--purpose", "Die Firma.")[0], 0)
        shown = json.loads(self.run_cli("view", "apps")[1])["apps"][0]
        self.assertEqual((shown["title"], shown["kind"], shown["purpose"]), ("Firma", "Notes", "Die Firma."))
        self.run_cli("describe", "notes", "--title", "")
        self.assertEqual(self.apps()[0], {"name": "notes", "skill": "_skills/notes", "workdir": "a", "purpose": "Die Firma."})
        self.assertEqual(self.run_cli("describe", "notes")[0], 2)

    def test_a_running_host_is_named_the_apps_as_they_are_now(self):
        root, own = Root(self.root), {"": ("aios", self.root)}
        self.assertEqual(list(web._named(root, own)), ["", "apps/notes"])
        self.clone("--original-purpose", "Die Firma.")
        named = web._named(root, own)
        self.assertEqual(list(named), ["", "apps/notes", "apps/notizen-privat"])
        self.assertEqual(named["apps/notizen-privat"][1], self.root / "notizen-privat")
        (self.root / "aios.json").write_text("{half")
        self.assertEqual(list(web._named(root, own)), [""])


if __name__ == "__main__":
    import unittest
    unittest.main()
