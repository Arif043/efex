"""Keeping the accounts of a host: what an administrator may do, what everyone may do, and what nobody may."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from host import Accounts, Host, HostError, Transcriber

try:
    from host import testing
except ImportError:
    testing = None

BEN = "another long phrase"


class TestAdministrators(unittest.TestCase):
    def setUp(self):
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.accounts = Accounts(self.folder / "accounts.sqlite")

    def test_the_first_account_keeps_the_accounts(self):
        self.accounts.add("anna", "a long test phrase")
        self.accounts.add("ben", BEN)
        self.accounts.add("cara", BEN, admin=True)
        self.assertEqual([(a.name, a.admin) for a in self.accounts.listed()], [("anna", True), ("ben", False), ("cara", True)])

    def test_a_new_password_keeps_what_the_account_is(self):
        self.accounts.add("anna", "a long test phrase")
        self.accounts.add("anna", BEN)
        self.assertTrue(self.accounts.is_admin("anna"))
        self.assertEqual(self.accounts.verified("anna", BEN), "anna")

    def test_the_last_administrator_stays(self):
        self.accounts.add("anna", "a long test phrase")
        self.accounts.add("ben", BEN)
        self.assertRaises(HostError, self.accounts.remove, "anna")
        self.assertRaises(HostError, self.accounts.set_admin, "anna", False)
        self.accounts.set_admin("ben", True)
        self.accounts.set_admin("anna", False)
        self.assertTrue(self.accounts.remove("anna"))
        self.assertRaises(HostError, self.accounts.set_admin, "nobody", True)

    def test_a_changed_password_ends_every_other_session(self):
        self.accounts.add("anna", "a long test phrase")
        here, elsewhere = self.accounts.open("anna"), self.accounts.open("anna")
        self.accounts.set_password("anna", BEN, keep=here)
        self.assertEqual((self.accounts.who(here), self.accounts.who(elsewhere)), ("anna", None))

    def test_a_file_from_before_makes_its_oldest_account_an_administrator(self):
        file = self.folder / "old.sqlite"
        db = sqlite3.connect(file)
        db.executescript("create table accounts (name text primary key, password text not null, created real not null);"
                         "insert into accounts values ('ben', 'x', 2), ('anna', 'x', 1);")
        db.commit()
        db.close()
        self.assertEqual([(a.name, a.admin) for a in Accounts(file).listed()], [("anna", True), ("ben", False)])


@unittest.skipUnless(testing, "FastAPI and uvicorn are not installed")
class TestUsersOverHttp(unittest.TestCase):
    def setUp(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.accounts = testing.test_accounts(folder)  # anna, the first account: an administrator
        self.accounts.add("ben", BEN)
        host = Host(testing.KEY, {}, Transcriber(None), access=testing.test_access(self.accounts))
        self.anna = testing.served(self, host, self.accounts)
        self.ben = testing.Caller(self.anna.port)
        self.addCleanup(self.ben.close)
        self.anna.sign_in()
        self.ben.sign_in("ben", BEN)

    def names(self):
        return [user["name"] for user in json.loads(self.anna.call("/auth/users")[1])["users"]]

    def test_everyone_learns_what_they_are(self):
        self.assertEqual(json.loads(self.anna.call("/auth/me")[1]), {"name": "anna", "admin": True})
        self.assertEqual(json.loads(self.ben.call("/auth/me")[1]), {"name": "ben", "admin": False})

    def test_only_an_administrator_sees_and_keeps_the_accounts(self):
        self.assertEqual(self.names(), ["anna", "ben"])
        self.assertEqual(self.ben.call("/auth/users")[0], 403)
        self.assertEqual(self.ben.call("/auth/users", {"name": "cara", "password": BEN})[0], 403)
        self.assertEqual(self.ben.call("/auth/users/anna/remove", {})[0], 403)
        self.assertEqual(self.ben.call("/auth/users/ben/role", {"admin": True})[0], 403)
        guest = testing.Caller(self.anna.port)
        self.addCleanup(guest.close)
        self.assertEqual(guest.call("/auth/users")[0], 401)

    def test_an_administrator_adds_an_account_that_can_sign_in(self):
        self.assertEqual(self.anna.call("/auth/users", {"name": "Cara", "password": BEN})[0], 200)
        self.assertEqual(self.names(), ["anna", "ben", "cara"])
        cara = testing.Caller(self.anna.port)
        self.addCleanup(cara.close)
        self.assertEqual(cara.sign_in("cara", BEN)[0], 200)
        self.assertEqual(self.anna.call("/auth/users", {"name": "cara", "password": BEN})[0], 409)
        self.assertEqual(self.anna.call("/auth/users", {"name": "dora", "password": "short"})[0], 400)
        self.assertEqual(self.anna.call("/auth/users", {"name": "x", "password": BEN})[0], 400)

    def test_a_removed_account_is_signed_out_at_once(self):
        self.assertEqual(self.anna.call("/auth/users/ben/remove", {})[0], 200)
        self.assertEqual(self.ben.call("/auth/me")[0], 401)
        self.assertEqual(self.anna.call("/auth/users/ben/remove", {})[0], 404)

    def test_nobody_removes_themselves_or_the_last_administrator(self):
        self.assertEqual(self.anna.call("/auth/users/anna/remove", {})[0], 400)
        status, text, _ = self.anna.call("/auth/users/anna/role", {"admin": False})
        self.assertEqual((status, "last administrator" in text), (400, True))
        self.assertEqual(self.anna.call("/auth/users/ben/role", {"admin": True})[0], 200)
        self.assertEqual(self.ben.call("/auth/users")[0], 200)
        self.assertEqual(self.ben.call("/auth/users/anna/remove", {})[0], 200)

    def test_a_password_an_administrator_gives_signs_the_account_out(self):
        self.assertEqual(self.anna.call("/auth/users/ben/password", {"password": "a third long phrase"})[0], 200)
        self.assertEqual(self.ben.call("/auth/me")[0], 401)
        self.assertEqual(self.ben.sign_in("ben", "a third long phrase")[0], 200)

    def test_everyone_changes_their_own_password_with_the_current_one(self):
        self.assertEqual(self.ben.call("/auth/password", {"current": "wrong", "password": "a third long phrase"})[0], 403)
        self.assertEqual(self.ben.call("/auth/password", {"current": BEN, "password": "short"})[0], 400)
        self.assertEqual(self.ben.call("/auth/password", {"current": BEN, "password": "a third long phrase"})[0], 200)
        self.assertEqual(self.ben.call("/auth/me")[0], 200)  # this session stays
        self.assertEqual(self.accounts.verified("ben", BEN), None)

    def test_another_site_changes_nothing(self):
        foreign = {"Origin": "https://evil.example"}
        self.assertEqual(self.anna.call("/auth/users", {"name": "cara", "password": BEN}, headers=foreign)[0], 403)
        self.assertEqual(self.anna.call("/auth/users/ben/remove", {}, headers=foreign)[0], 403)
        self.assertEqual(self.anna.call("/auth/password", {"current": "x", "password": BEN}, origin=False)[0], 403)
        self.assertEqual(self.names(), ["anna", "ben"])


if __name__ == "__main__":
    unittest.main()
