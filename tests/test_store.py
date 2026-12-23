"""The Skill Store: a catalog names the apps efex offers, the store shows which are here, and one of them comes
into the workspace as any other app does."""
import json
import os
import unittest
from unittest import mock

from test_efex import HOME, EfexBase

import store  # noqa: E402
from host import load  # noqa: E402
from host.routes import find  # noqa: E402


class TestStore(EfexBase):
    def setUp(self):
        super().setUp()
        self.catalog = self.skill.parent / "catalog.json"
        self.offer({"name": "notes", "title": {"en": "Notes", "de": "Notizen"}, "description": "Keeps notes.", "category": "Organisation", "source": "notes-skill"},
                   {"name": "later", "title": "Later", "source": ""}, {"name": "Not A Name", "title": "Broken", "source": "x"})
        patched = mock.patch.dict(os.environ, {store.ENV: str(self.catalog)})
        patched.start()
        self.addCleanup(patched.stop)
        self.run_cli("init")

    def offer(self, *entries):
        self.catalog.write_text(json.dumps({"apps": list(entries)}))

    def shown(self):
        return {entry["name"]: entry for entry in json.loads(self.run_cli("view", "store")[1])["apps"]}

    def test_the_store_shows_what_the_catalog_offers_and_never_where_it_lies(self):
        shown = self.shown()
        self.assertEqual(sorted(shown), ["later", "notes"])  # an entry that cannot be an app is left out
        self.assertEqual(shown["notes"], {"name": "notes", "title": {"en": "Notes", "de": "Notizen"}, "description": "Keeps notes.",
                                          "category": "Organisation", "icon": "", "colour": "", "available": True, "installed": []})
        self.assertEqual((shown["later"]["available"], shown["later"]["installed"]), (False, []))

    def test_an_app_of_the_store_comes_in_as_any_other_and_is_marked_as_here(self):
        seen = json.loads(self.run_cli("store-add", "notes", "--look")[1])
        self.assertEqual((seen["name"], seen["here"], self.shown()["notes"]["installed"]), ("notes", False, []))
        code, out, err = self.run_cli("store-add", "notes", "--json")
        self.assertEqual((code, err, json.loads(out)), (0, "", {"app": "notes", "title": "Notes", "skill": "_skills/notes"}))
        self.assertEqual(((self.root / "_skills" / "notes" / "app.json").is_file(), (self.root / "notes").is_dir()), (True, True))
        self.assertEqual(self.shown()["notes"]["installed"], ["notes"])
        self.assertIn("(here: notes)", self.run_cli("store")[1])
        self.assertIn("in this workspace already", self.run_cli("store-add", "notes")[2])
        self.run_cli("remove", "notes")
        self.assertEqual(self.shown()["notes"]["installed"], [])

    def test_what_is_not_offered_or_only_announced_is_refused(self):
        code, _, err = self.run_cli("store-add", "elsewhere")
        self.assertEqual((code, "offers no app 'elsewhere'" in err), (2, True))
        self.assertIn("cannot be taken yet", self.run_cli("store-add", "later")[2])
        self.catalog.write_text("no json")
        self.assertIn("cannot be read", self.run_cli("view", "store")[2])

    def test_a_git_address_is_taken_as_it_is_and_a_folder_beside_the_catalog(self):
        self.assertEqual(store.source_of({"name": "shop", "source": "https://example.com/shop.git"}), "https://example.com/shop.git")
        self.assertEqual(store.source_of(store.entry_of("notes")), str(self.skill))


class TestOwnCatalog(unittest.TestCase):
    def test_the_catalog_efex_brings_is_sound(self):
        entries = store.offered()
        self.assertEqual(len(entries), len(json.loads(store.CATALOG.read_text(encoding="utf-8"))["apps"]))  # none left out
        self.assertEqual(len({entry["name"] for entry in entries}), len(entries))
        for entry in entries:
            for text in (entry["title"], entry["description"]):
                self.assertTrue(text if isinstance(text, str) else text.get("en") and text.get("de"), entry["name"])
            self.assertTrue(entry["category"] and (not entry["source"] or entry["source"].startswith("https://")), entry["name"])

    def test_only_an_administrator_takes_an_app_of_the_store(self):
        app = load(HOME)
        self.assertEqual([find(app, method, path)[0].admin for method, path in (("get", "store"), ("post", "store/look"), ("post", "store/add"))],
                         [False, True, True])


if __name__ == "__main__":
    unittest.main()
