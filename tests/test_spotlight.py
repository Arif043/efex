"""Spotlight: the host answers on every page what its composer finds (GET /spotlight), only to who is signed in;
efex finds its own pages and apps by their name and the notes of the context by their words."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
sys.path.insert(0, str(_Path(__file__).resolve().parent.parent / "lib"))
import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from host import Host, Transcriber

import spotlight
from root import Root

try:
    from host import testing
except ImportError:
    testing = None

EFEX = Path(__file__).resolve().parent.parent / "scripts" / "efex.py"


@unittest.skipUnless(testing, "FastAPI and uvicorn are not installed")
class TestOverHttp(unittest.TestCase):
    def setUp(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.accounts = testing.test_accounts(folder)
        self.asked = []
        finder = lambda words, language: self.asked.append((words, language)) or [{"kind": "note", "title": "Preise", "detail": "", "open": "/n"}]  # noqa: E731
        host = Host(testing.KEY, {}, Transcriber(None), access=testing.test_access(self.accounts), finder=finder)
        self.anna = testing.served(self, host, self.accounts)
        self.nobody = testing.Caller(self.anna.port)
        self.addCleanup(self.nobody.close)

    def test_who_is_signed_in_gets_what_the_composer_finds(self):
        self.anna.sign_in()
        status, body = self.anna.call("/spotlight?text=preis&language=de")[:2]
        self.assertEqual((status, json.loads(body)["items"][0]["title"]), (200, "Preise"))
        self.assertEqual(self.asked, [("preis", "de")])

    def test_no_words_ask_nothing(self):
        self.anna.sign_in()
        self.assertEqual(json.loads(self.anna.call("/spotlight?text=%20")[1]), {"items": []})
        self.assertEqual(self.asked, [])

    def test_nobody_else(self):
        self.assertEqual(self.nobody.call("/spotlight?text=preis")[0], 401)
        self.assertEqual(self.asked, [])


class TestEfex(unittest.TestCase):
    def setUp(self):
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.efex("init")
        self.efex("note-add", "--title", "Preisliste 2027", stdin="4 € im Monat.")
        self.root = Root(self.folder)

    def efex(self, *args, stdin=""):
        subprocess.run([sys.executable, str(EFEX), "--root", str(self.folder), *args], input=stdin, text=True, capture_output=True, check=True)

    def test_notes_by_their_words_open_in_the_workspace(self):
        found = spotlight.found(self.root, "monat")
        self.assertEqual([(i["kind"], i["title"], i["detail"]) for i in found], [("note", "Preisliste 2027", "4 € im Monat.")])
        self.assertTrue(found[0]["open"].startswith("/_notes/n/"))

    def test_the_workspace_pages_by_their_name_in_the_language_asked(self):
        self.assertEqual([i["title"] for i in spotlight.found(self.root, "einst", "de-DE")], ["Einstellungen"])
        self.assertEqual([i["open"] for i in spotlight.found(self.root, "settings", "en")], ["/_settings"])
        self.assertEqual([i["title"] for i in spotlight.found(self.root, "ayar", "tr-TR")], ["Ayarlar"])
        self.assertEqual([i["title"] for i in spotlight.found(self.root, "kasa", "fr")], ["Vault"])  # found by any name, shown in English
        self.assertEqual([(i["title"], i["open"], i["picture"]) for i in spotlight.found(self.root, "backup", "de")], [("Backups", "/_backups", "/img/icons/backups.png")])

    def test_nothing_for_no_words(self):
        self.assertEqual(spotlight.found(self.root, "  "), [])


if __name__ == "__main__":
    unittest.main()
