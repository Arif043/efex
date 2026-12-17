"""The demo of the dashboard (demo/build.py): a folder of static files whose data was read from the café of
demo/seed.py, without anything of this computer or of who builds it."""
import getpass
import json
import sys
import tempfile
import unittest
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "demo"))

import build  # noqa: E402

try:
    import cryptography  # noqa: F401  the vault of the seeded root needs it
except ImportError:
    cryptography = None


@unittest.skipIf(cryptography is None, "the demo's workspace needs the package cryptography")
class TestDemo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.out = build.built(Path(cls.folder.name).resolve() / "demo")
        cls.data = json.loads((cls.out / "demo" / "data.json").read_text(encoding="utf-8"))

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    def test_the_folder_holds_the_pages_the_kit_and_the_demo(self):
        for path in ("index.html", "js/app.js", "kit/server.js", "kit/vendor/lit.js", "ui/all.js", "demo/start.js", "demo/server.js"):
            self.assertTrue((self.out / path).is_file(), path)
        self.assertIn("demo/start.js", (self.out / "index.html").read_text(encoding="utf-8"))
        self.assertFalse((self.out / "sw.js").exists(), "the demo registers no service worker")

    def test_every_note_is_there_with_its_versions(self):
        notes = self.data["get"]["notes"]["notes"]
        self.assertEqual(len(notes), len(build.seed.NOTES))
        for note in notes:
            self.assertIn(f"notes/{note['id']}", self.data["get"])
            versions = self.data["get"][f"notes/{note['id']}/versions"]["versions"]
            self.assertTrue(versions and all(entry["who"] == build.seed.AUTHOR for entry in versions))

    def test_files_inbox_and_automations_come_from_the_cafe(self):
        self.assertEqual(sorted(self.data["texts"]), sorted(f"{folder}/{name}" if folder else name for folder, name, _ in build.seed.FILES))
        inbox = self.data["get"]["inbox"]
        self.assertEqual({item["kind"] for item in inbox["items"]}, {"approval", "notice"})
        self.assertEqual(len(inbox["automations"]), len(build.seed.AUTOMATIONS))
        approval = next(item for item in inbox["items"] if item["kind"] == "approval")
        self.assertIn(approval["source"], {automation["name"] for automation in inbox["automations"]})

    def test_nothing_of_this_computer_goes_in(self):
        text = json.dumps(self.data, ensure_ascii=False)
        for told in (str(Path.home()), getpass.getuser(), tempfile.gettempdir()):
            self.assertNotIn(told.lower(), text.lower())
        self.assertEqual(self.data["get"]["apps"]["root"], build.SHOWN_ROOT)

    def test_a_folder_that_is_not_empty_is_refused(self):
        with self.assertRaises(SystemExit):
            build.built(self.out)


if __name__ == "__main__":
    unittest.main()
