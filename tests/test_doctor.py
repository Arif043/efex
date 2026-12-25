"""'doctor': what stands in the way of a workspace is said with what to do about it, and nothing is changed."""
import json
from unittest import mock

from test_efex import EfexBase

import commands  # noqa: E402
import doctor  # noqa: E402
from findings import BAD, GOOD, OPEN  # noqa: E402
from host import Accounts  # noqa: E402
from root import Root, RootError  # noqa: E402

READY = {"label": "Claude Code", "installed": True, "in_turn": True, "signed_in": True, "get": "https://example.com", "sign_in": "claude auth login"}


class TestDoctor(EfexBase):
    def looked(self, what, port=1):
        return next(one for one in doctor.looked(Root(self.root), port, {what: doctor.LOOKS[what]}))

    def test_where_there_is_no_workspace_it_says_how_to_begin(self):
        found = {one.what: one for one in doctor.looked(Root(self.root / "nowhere"), 1)}
        self.assertEqual(set(found), {"Python", "Programs", "Agents", "Workspace"})
        self.assertEqual(found["Workspace"].state, BAD)
        self.assertIn("efex start", found["Workspace"].fix)

    def test_a_new_workspace_lacks_an_account_apps_and_a_backup(self):
        self.run_cli("init")
        self.assertEqual([self.looked(what).state for what in ("Accounts", "Apps", "Backups", "Vault")], [BAD, OPEN, OPEN, GOOD])
        Accounts(self.root / "accounts.sqlite").add("anna", "a phrase that is long")
        self.assertEqual((self.looked("Accounts").state, self.looked("Accounts").said), (GOOD, "anna can sign in"))
        self.run_cli("backup")
        self.assertIn("today", self.looked("Backups").said)

    def test_an_app_that_cannot_be_read_is_named(self):
        self.run_cli("init")
        self.run_cli("add", str(self.skill))
        self.assertIn("pages are missing", self.looked("Apps").said)
        (self.root / "_skills" / "notes" / "pages").mkdir()
        self.assertEqual(self.looked("Apps").state, GOOD)
        (self.root / "_skills" / "notes" / "app.json").write_text("{")
        self.assertEqual(self.looked("Apps").state, BAD)
        self.assertIn("notes: ", self.looked("Apps").said)

    def test_of_the_agents_one_that_is_signed_in_is_enough(self):
        for agents, state, fix in (([READY], GOOD, ""), ([{**READY, "signed_in": False}], BAD, "claude auth login"),
                                   ([{**READY, "signed_in": False}, {**READY, "label": "Codex"}], GOOD, ""), ([{**READY, "installed": False, "signed_in": False}], BAD, "https://example.com")):
            with self.subTest(state=state, fix=fix), mock.patch("onboarding.assistants", return_value=agents):
                found = self.looked("Agents")
                self.assertEqual(found.state, state)
                self.assertIn(fix, found.fix)

    def test_nobody_efex_or_a_stranger_answers_at_the_port(self):
        self.run_cli("init")
        commands.hosted(Root(self.root), 1)
        for answer, state in ((None, OPEN), (True, GOOD), (False, BAD)):
            with self.subTest(answer=answer), mock.patch.object(doctor, "_answers", return_value=answer):
                self.assertEqual(self.looked("Dashboard").state, state)

    def test_the_dashboard_of_another_workspace_is_not_taken_for_this_one(self):
        self.run_cli("init")
        root = Root(self.root)
        with mock.patch.object(doctor, "_answers", return_value=True):
            self.assertIn("Another workspace", self.looked("Dashboard").said)  # this one was never served
            commands.hosted(root, 1)
            self.assertEqual(self.looked("Dashboard").state, GOOD)
            self.assertIn("--port 3", self.looked("Dashboard", 2).fix)
            with mock.patch("os.kill", side_effect=ProcessLookupError):  # its host ended, and another took the port
                self.assertIn("Another workspace", self.looked("Dashboard").said)

    def test_little_room_on_the_disk_is_said(self):
        self.run_cli("init")
        for free, state in ((50, GOOD), (3, OPEN), (0.5, BAD)):
            with mock.patch("shutil.disk_usage", return_value=mock.Mock(free=free * doctor.GIGABYTE)):
                self.assertEqual(self.looked("Disk").state, state)

    def test_a_look_that_fails_does_not_keep_the_others_from_being_made(self):
        def broken(root, port):
            raise RootError("no key")
        self.run_cli("init")
        found = doctor.looked(Root(self.root), 1, {"Vault": broken, "Apps": doctor.LOOKS["Apps"]})
        self.assertEqual([(one.what, one.state) for one in found], [("Vault", BAD), ("Apps", OPEN)])

    def test_the_command_ends_with_1_as_long_as_something_does_not_work(self):
        self.run_cli("init")
        with mock.patch("onboarding.assistants", return_value=[READY]):
            code, out, _ = self.run_cli("doctor", "--port", "1", "--json")
        self.assertEqual(code, 1)
        self.assertEqual({one["what"] for one in json.loads(out)["findings"]}, set(doctor.LOOKS))
