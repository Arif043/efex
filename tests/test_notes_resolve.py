"""Notes in an app: the links of an app's text resolved to the notes of the notes of the context (note-resolve), and the
command handed to every app when it comes into the dashboard ({notes})."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from test_notes import NotesBase

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from host.cli import Cli  # noqa: E402
from host.contract import load  # noqa: E402
from host.host import Mounted  # noqa: E402
from host.run import _subscribed  # noqa: E402

SCRIPT = 'import pathlib, sys\npathlib.Path(__file__).with_name("seen").write_text("|".join(sys.argv[1:]))\n'


class TestResolve(NotesBase):
    def resolved(self, text):
        code, out, err = self.run_cli("note-resolve", "--text", text)
        self.assertEqual(code, 0, err)
        return json.loads(out)

    def test_the_notes_a_text_links_to_as_they_are_now(self):
        self.note("Preisliste", "4 € im Monat. Siehe [[Rabatte]].")
        self.note("Rabatte", "Keine.")
        found = self.resolved("Preise: [[preisliste|die Liste]], [[Preisliste#Monat]] und [[Gibt es nicht]].")
        self.assertEqual([(n["title"], n["content"]) for n in found["notes"]], [("Preisliste", "4 € im Monat. Siehe [[Rabatte]].")])
        self.assertEqual(found["missing"], ["Gibt es nicht"])  # and the note linked in turn is not given
        self.run_cli("note-write", "Preisliste", "--text", "5 € im Monat.")
        self.assertEqual(self.resolved("[[Preisliste]]")["notes"][0]["content"], "5 € im Monat.")

    def test_a_text_without_links_names_nothing(self):
        self.assertEqual(self.resolved("Nur Text."), {"notes": [], "missing": [], "left_out": []})

    def test_the_dashboard_hands_every_app_the_command(self):
        import web
        from root import Root
        told = web.told(Root(self.root))
        command = json.loads(told["notes"])
        self.assertEqual(command[-3:], ["--root", str(self.root), "note-resolve"])


class TestHanded(unittest.TestCase):
    def mounted(self, folder, told):
        (folder / "app.py").write_text(SCRIPT)
        (folder / "app.json").write_text(json.dumps({"name": "shop", "cli": ["python", "app.py"], "static": "pages",
                                                     "lifecycle": {"onMounted": ["subscribe", "--notes={notes=}"]}}))
        app = load(folder)
        cli = Cli(app, folder)
        _subscribed(SimpleNamespace(note=lambda *said: None, public="", wake_key="k", told=told), "http://127.0.0.1:1", "apps/shop", Mounted(app, cli, None, None, "shop"), True)
        return (folder / "seen").read_text()

    def test_a_value_the_composer_adds_reaches_the_app_and_without_it_the_default(self):
        with tempfile.TemporaryDirectory() as raw:
            folder = Path(raw)
            self.assertIn('--notes=["efex", "note-resolve"]', self.mounted(folder, {"notes": '["efex", "note-resolve"]'}))
            self.assertEqual(self.mounted(folder, {}), "subscribe|--notes=")


if __name__ == "__main__":
    unittest.main()
