"""Accounts of a host for a team: passwords, sessions, the slowing of guesses, and where a host may listen."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import shutil
import sqlite3
from contextlib import closing
import tempfile
import unittest
from pathlib import Path


from host import HostError, Listen  # noqa: E402
import socket  # noqa: E402

from host.access import Cookies, SessionAccess, SessionCookie, host_name, search_domains  # noqa: E402
from host.accounts import SESSION_SECONDS, Accounts, Throttle  # noqa: E402

PASSWORD = "a long test phrase"


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


class AccountsBase(unittest.TestCase):
    def setUp(self):
        folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, folder, True)
        self.clock = Clock()
        self.folder, self.file = folder, folder / "accounts.sqlite"
        self.accounts = Accounts(self.file, self.clock)
        self.accounts.add("Anna", PASSWORD)


class TestAccounts(AccountsBase):
    def test_only_the_right_password_verifies_and_names_are_lower_case(self):
        self.assertEqual(self.accounts.verified("ANNA ", PASSWORD), "anna")
        self.assertIsNone(self.accounts.verified("anna", PASSWORD + "x"))
        self.assertIsNone(self.accounts.verified("nobody", PASSWORD))

    def test_the_file_holds_neither_password_nor_session_key_and_only_the_owner_reads_it(self):
        key = self.accounts.open("anna")
        with closing(sqlite3.connect(self.file)) as db:
            kept = " ".join(str(row) for table in ("accounts", "sessions") for row in db.execute(f"select * from {table}"))
        self.assertNotIn(PASSWORD, kept)
        self.assertNotIn(key, kept)
        self.assertEqual(self.file.stat().st_mode & 0o777, 0o600)

    def test_a_short_password_and_an_odd_name_are_refused(self):
        self.assertRaises(HostError, self.accounts.add, "ben", "short")
        self.assertRaises(HostError, self.accounts.add, "b", PASSWORD)
        self.assertRaises(HostError, self.accounts.add, "ben smith", PASSWORD)

    def test_a_session_holds_until_closed_expired_or_the_password_changes(self):
        first, second, third = (self.accounts.open("anna") for _ in range(3))
        self.assertEqual(self.accounts.who(first), "anna")
        self.assertIsNone(self.accounts.who("guessed"))
        self.assertIsNone(self.accounts.who(""))
        self.accounts.close(first)
        self.assertIsNone(self.accounts.who(first))
        self.clock.now += SESSION_SECONDS + 1
        self.assertIsNone(self.accounts.who(second))
        fresh = self.accounts.open("anna")
        self.accounts.add("anna", PASSWORD + " new")
        self.assertIsNone(self.accounts.who(fresh))
        self.assertIsNone(self.accounts.who(third))

    def test_a_removed_account_is_signed_out(self):
        key = self.accounts.open("anna")
        self.assertTrue(self.accounts.remove("anna"))
        self.assertFalse(self.accounts.remove("anna"))
        self.assertIsNone(self.accounts.who(key))
        self.assertEqual(self.accounts.names(), [])


class TestThrottle(unittest.TestCase):
    def test_five_wrong_tries_block_for_a_while_and_a_right_one_clears(self):
        clock = Clock()
        throttle = Throttle(clock=clock)
        for _ in range(4):
            throttle.failed("anna|1.2.3.4")
        self.assertFalse(throttle.blocked("anna|1.2.3.4"))
        throttle.failed("anna|1.2.3.4")
        self.assertTrue(throttle.blocked("anna|1.2.3.4"))
        self.assertFalse(throttle.blocked("anna|5.6.7.8"))
        clock.now += 301
        self.assertFalse(throttle.blocked("anna|1.2.3.4"))
        throttle.failed("ben|1")
        throttle.passed("ben|1")
        self.assertFalse(throttle.blocked("ben|1"))


class TestAccess(AccountsBase):
    def setUp(self):
        super().setUp()
        self.cookie = Cookies()
        self.access = SessionAccess(self.accounts, self.cookie, ("127.0.0.1", "crm.example.com"), "the-key")
        self.session = f"session={self.accounts.open('anna')}"

    def test_a_session_counts_only_under_a_name_of_the_host(self):
        self.assertEqual(self.access.who({"host": "crm.example.com", "cookie": self.session}, "GET"), "anna")
        self.assertIsNone(self.access.who({"host": "evil.example", "cookie": self.session}, "GET"))
        self.assertIsNone(self.access.who({"host": "crm.example.com"}, "GET"))
        self.assertIsNone(self.access.who({"host": "crm.example.com", "cookie": "session=guessed"}, "GET"))

    def test_a_change_must_come_from_a_page_of_the_host(self):
        ours = {"host": "crm.example.com", "cookie": self.session, "origin": "https://crm.example.com"}
        self.assertEqual(self.access.who(ours, "POST"), "anna")
        self.assertIsNone(self.access.who({**ours, "origin": "https://evil.example"}, "POST"))
        self.assertIsNone(self.access.who({"host": "crm.example.com", "cookie": self.session}, "POST"))

    def test_the_hosts_own_agents_come_with_the_key(self):
        self.assertEqual(self.access.who({"host": "127.0.0.1:8400", "x-host-token": "the-key"}, "POST"), "agent")
        self.assertIsNone(self.access.who({"host": "127.0.0.1:8400", "x-host-token": "wrong"}, "POST"))
        self.assertIsNone(SessionAccess(self.accounts, self.cookie, ("127.0.0.1",), "").who({"host": "127.0.0.1"}, "GET"))

    def test_the_hosts_own_agents_come_with_the_key(self):
        access = SessionAccess(self.accounts, self.cookie, ("127.0.0.1",), "k")
        self.assertEqual(access.who({"host": "127.0.0.1:1", "x-host-token": "k"}, "POST"), "agent")
        self.assertIsNone(access.who({"host": "127.0.0.1:1", "x-host-token": "guess"}, "GET"))

    def test_listening_in_the_network_it_is_reached_by_an_address_or_the_computers_name(self):
        lan = SessionAccess(self.accounts, self.cookie, ("127.0.0.1", "localhost"), "k", network=True)
        computer = socket.gethostname().lower().removesuffix(".local")
        for name in ("192.168.1.20:8400", "[fe80::1]:8400", "10.0.0.5", f"{computer}.local:8400"):
            self.assertEqual(lan.who({"host": name, "cookie": self.session}, "GET"), "anna", name)
        self.assertIsNone(lan.who({"host": "evil.example", "cookie": self.session}, "GET"))
        self.assertIsNone(self.access.who({"host": "192.168.1.20", "cookie": self.session}, "GET"))

    def test_the_domains_of_this_computers_networks_come_from_the_resolver(self):
        resolver = self.folder / "resolv.conf"
        resolver.write_text("# by Tailscale\nsearch tailcc85fc.ts.net. fritz.box\nnameserver 100.100.100.100\ndomain Home.Arpa\n")
        self.assertEqual(search_domains(resolver), ["tailcc85fc.ts.net", "fritz.box", "home.arpa"])
        self.assertEqual(search_domains(self.folder / "missing"), [])

    def test_the_cookie_is_the_secure_one_only_under_a_public_name(self):
        cookies = Cookies(("crm.example.com",))
        self.assertTrue(cookies.of({"host": "crm.example.com"}).secure)
        self.assertFalse(cookies.of({"host": "192.168.1.20:8400"}).secure)
        self.assertEqual(host_name({"host": "[::1]"}), "::1")

    def test_over_tls_the_cookie_is_tied_to_the_host(self):
        secure = SessionCookie(secure=True)
        self.assertEqual(secure.name, "__Host-session")
        self.assertTrue(secure.settings["secure"] and secure.settings["httponly"])
        self.assertEqual(secure.key({"cookie": "session=a; __Host-session=b"}), "b")


class TestListen(unittest.TestCase):
    def test_a_host_listens_in_the_whole_network_unless_told_otherwise(self):
        listen = Listen(8400, Path("a")).checked()
        self.assertTrue(listen.everywhere)
        self.assertEqual(listen.local, "127.0.0.1")
        self.assertEqual(listen.known, ("127.0.0.1", "localhost"))
        self.assertEqual(listen.cookies.public, ())

    def test_it_may_listen_on_this_computer_alone(self):
        alone = Listen(8400, Path("a"), "127.0.0.1").checked()
        self.assertFalse(alone.everywhere)
        self.assertRaises(HostError, Listen(8400, Path("a"), " ").checked)

    def test_it_may_be_reached_from_outside_and_a_public_name_means_tls(self):
        team = Listen(8400, Path("a"), "10.0.0.5", ("CRM.example.com",)).checked()
        self.assertEqual(team.known, ("127.0.0.1", "localhost", "10.0.0.5", "crm.example.com"))
        self.assertEqual(team.cookies.public, ("crm.example.com",))
        self.assertEqual(Listen(8400, Path("a"), "10.0.0.5").checked().cookies.public, ())


if __name__ == "__main__":
    unittest.main()
