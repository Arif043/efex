"""The demo of the dashboard (demo/build.py): a folder of static files whose data was read from the café of
demo/seed.py, without anything of this computer or of who builds it."""
import getpass
import json
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "demo"))

import build  # noqa: E402

try:
    import cryptography  # noqa: F401  the vault of the seeded root needs it
except ImportError:
    cryptography = None


# A small app with a demo: a shelf of jars, numbered as they come. Its seed names the second jar by what adding printed.
SHELF = textwrap.dedent("""\
    import argparse, json, sys
    from pathlib import Path
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("command")
    parser.add_argument("args", nargs="*")
    parser.add_argument("--title", default="")
    given = parser.parse_args()
    store = Path(given.root) / "shelf.json"
    jars = json.loads(store.read_text()) if store.exists() else []
    if given.command == "init":
        store.parent.mkdir(parents=True, exist_ok=True)
        store.write_text("[]")
    elif given.command == "add":
        jars.append({"id": str(len(jars) + 1), "title": given.title, "label": sys.stdin.read()})
        store.write_text(json.dumps(jars))
        print(jars[-1]["id"])
    elif given.command == "label":
        next(jar for jar in jars if jar["id"] == given.args[0])["title"] += " (labelled)"
        store.write_text(json.dumps(jars))
    elif given.args == ["jars"]:
        print(json.dumps({"jars": [{"id": jar["id"], "title": jar["title"]} for jar in jars]}))
    elif given.args[0] == "jar":
        print(json.dumps(next(jar for jar in jars if jar["id"] == given.args[1])))
    """)


def shelf(folder: Path) -> Path:
    (folder / "web" / "static" / "js").mkdir(parents=True)
    (folder / "demo").mkdir()
    (folder / "shelf.py").write_text(SHELF)
    (folder / "web" / "static" / "js" / "app.js").write_text("export function mount() {}\n")
    (folder / "web" / "static" / "js" / "demo.js").write_text("export const ran = () => undefined;\n")
    (folder / "web" / "static" / "index.html").write_text("<!doctype html>")
    (folder / "demo" / "seed.json").write_text(json.dumps([
        {"run": ["init"]}, {"run": ["add", "--title=Jam"], "stdin": "plum"}, {"run": ["add", "--title=Honey"], "as": "honey"},
        {"run": ["label", "{honey}"]}]))
    (folder / "app.json").write_text(json.dumps({
        "name": "shelf", "title": "Shelf", "cli": ["python", "shelf.py"], "workdir": {"option": "--root", "default": "~/shelf"}, "static": "web/static",
        "frontend": {"module": "js/app.js", "demo": {"seed": "demo/seed.json", "views": {"jars/{id}": "jars.jars[].id"}, "module": "js/demo.js"}},
        "routes": [{"get": "jars", "run": ["view", "jars"]}, {"get": "jars/{id}", "run": ["view", "jar", "{id}"]}]}))
    return folder


@unittest.skipIf(cryptography is None, "the demo's workspace needs the package cryptography")
class TestDemo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.out = build.built(Path(cls.folder.name).resolve() / "demo", [shelf(Path(cls.folder.name).resolve() / "shelf")])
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

    def test_an_app_comes_in_with_what_its_seed_made_and_its_page(self):
        shelf = self.data["apps"]["shelf"]["get"]
        self.assertEqual(shelf["jars"], {"jars": [{"id": "1", "title": "Jam"}, {"id": "2", "title": "Honey (labelled)"}]})
        self.assertEqual((shelf["jars/1"]["label"], sorted(shelf)), ("plum", ["jars", "jars/1", "jars/2"]))
        listed = next(app for app in self.data["get"]["apps"]["apps"] if app["name"] == "shelf")
        self.assertEqual((listed["demo"], listed["base"]), ("js/demo.js", "apps/shelf/"))
        for path in ("apps/shelf/js/app.js", "apps/shelf/js/demo.js", "apps/shelf/kit/server.js", "apps/shelf/ui/all.js"):
            self.assertTrue((self.out / path).is_file(), path)
        self.assertFalse((self.out / "apps" / "shelf" / "index.html").exists(), "the app is mounted, not opened alone")

    def test_a_skill_without_a_demo_is_refused(self):
        folder = shelf(Path(self.folder.name) / "plain")
        contract = json.loads((folder / "app.json").read_text())
        del contract["frontend"]["demo"]
        (folder / "app.json").write_text(json.dumps(contract))
        with self.assertRaises(SystemExit):
            build.built(Path(self.folder.name) / "plain-demo", [folder])

    def test_the_chat_offers_the_hosts_agents_with_their_models(self):
        offered = {agent["name"]: agent for agent in self.data["agents"]}
        self.assertEqual(list(offered), ["claude", "codex"])
        self.assertEqual(offered["claude"]["label"], "Claude Code")
        self.assertIn("opus", [model["id"] for model in offered["claude"]["models"]])
        self.assertTrue(all(agent["available"] for agent in offered.values()))

    def test_a_folder_that_is_not_empty_is_refused(self):
        with self.assertRaises(SystemExit):
            build.built(self.out)


if __name__ == "__main__":
    unittest.main()
