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
from chats import Chats
from desk import Desk
from record import Record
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
        finder = lambda *asked: self.asked.append(asked) or [{"kind": "note", "title": "Preise", "detail": "", "open": "/n"}]  # noqa: E731
        host = Host(testing.KEY, {}, Transcriber(None), access=testing.test_access(self.accounts), finder=finder)
        self.anna = testing.served(self, host, self.accounts)
        self.nobody = testing.Caller(self.anna.port)
        self.addCleanup(self.nobody.close)

    def test_who_is_signed_in_gets_what_the_composer_finds(self):
        self.anna.sign_in()
        status, body = self.anna.call("/spotlight?text=preis&language=de")[:2]
        self.assertEqual((status, json.loads(body)["items"][0]["title"]), (200, "Preise"))
        self.anna.call("/spotlight?text=preis&within=1")
        self.assertEqual(self.asked, [("preis", "de", "anna", False), ("preis", "", "anna", True)])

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

    def within(self, words, user="anna"):
        desk = Desk(self.folder)
        return spotlight.Finder(self.root, desk)(words, "de", user, True), desk

    def app(self, answer):
        """An app whose search prints this."""
        skill = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (skill / "say.py").write_text(f"import sys\nif 'search' in sys.argv: print({answer!r})\nif {answer!r} == 'broken': sys.exit('Error: no store')\n")
        (skill / "app.json").write_text(json.dumps({"name": "crm", "title": {"en": "Customers", "de": "Kunden"}, "cli": ["python", "say.py"], "static": ".",
                                                    "workdir": {"option": "--root"}, "image": "icon.png", "search": ["search", "--text={text}"]}))
        self.efex("add", str(skill))

    def test_the_last_line_hands_the_words_to_the_agent(self):
        find = spotlight.Finder(self.root, Desk(self.root.folder))
        self.assertEqual(find("nothing is called so", "de", "anna", False), [spotlight.ASK])
        self.assertEqual(find("settings", "en", "anna", False)[-1], spotlight.ASK)
        self.assertEqual(find("  ", "en", "anna", False), [])

    def test_what_an_app_holds_opens_in_that_app(self):
        self.app(json.dumps({"items": [{"title": "Brandt Ltd", "detail": "since 2024", "open": "c/1"}, {"title": "Brandt & Co", "open": "https://evil.example"}]}))
        self.assertEqual(self.within("brandt")[0], [
            {"kind": "entry", "title": "Brandt Ltd", "detail": "Kunden · since 2024", "open": "/crm/c/1", "picture": "/apps/crm/icon.png"},
            {"kind": "entry", "title": "Brandt & Co", "detail": "Kunden", "open": "/crm", "picture": "/apps/crm/icon.png"}])
        self.assertEqual(self.within("b")[0], [])

    def test_an_app_that_cannot_be_searched_is_noted_once_and_hides_nothing(self):
        self.app("broken")
        (self.folder / "context" / "files" / "Brandt.pdf").write_text("x")
        desk = Desk(self.folder)
        find = spotlight.Finder(self.root, desk)
        for _ in range(2):
            self.assertEqual([item["title"] for item in find("brandt", "de", "anna", True)], ["Brandt.pdf"])
        self.assertEqual([entry["text"] for entry in Record(desk).recent()], ["Spotlight could not search this app: no store"])

    def test_chats_are_found_only_by_whoever_had_them(self):
        Chats(Desk(self.folder)).begin("c-1", "anna", "claude", "The offer for Brandt", [])
        self.assertEqual([(item["kind"], item["title"], item["open"]) for item in self.within("brandt")[0]], [("chat", "The offer for Brandt", "/_agent/c-1")])
        self.assertEqual(self.within("brandt", user="ben")[0], [])

    def test_nothing_for_no_words(self):
        self.assertEqual(spotlight.found(self.root, "  "), [])


if __name__ == "__main__":
    unittest.main()
