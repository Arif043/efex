"""The way in: the folder that is asked for, the first account by the link of the terminal, the business, the agents."""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from test_efex import HOME, EfexBase, efex

import agents_file  # noqa: E402
import onboarding  # noqa: E402
import where  # noqa: E402
from host import Accounts, Host, Transcriber  # noqa: E402
from host.agents import ClaudeCode, Codex, RoundRobin  # noqa: E402
from root import Root  # noqa: E402

try:
    from host import testing
except ImportError:
    testing = None

PHRASE = "a phrase that is long"


class TestWhere(unittest.TestCase):
    def setUp(self):
        self.base = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.enterContext(mock.patch.object(where, "_said"))

    def folder(self, *answers, command="start", person=True, given=None, env=None, cwd=None):
        left = list(answers)
        found = where.folder_of(given, command, env or {}, cwd or self.base, person, lambda question: left.pop(0))
        self.assertEqual(left, [], "a question less than expected")
        return found

    def root(self, name):
        (self.base / name).mkdir()
        (self.base / name / "efex.json").write_text("{}")
        return self.base / name

    def test_a_folder_that_is_named_is_not_asked_for(self):
        root = self.root("mine")
        self.assertEqual(self.folder(given=self.base / "x"), self.base / "x")
        self.assertEqual(self.folder(env={"EFEX_DIR": str(self.base / "y")}), self.base / "y")
        self.assertEqual(self.folder(cwd=root), root)

    def test_a_program_is_never_asked(self):
        self.assertEqual(self.folder(person=False), self.base)

    def test_a_person_names_the_folder_and_enter_takes_the_usual_one(self):
        self.assertEqual(self.folder(f"'{self.base}/my shop'"), self.base / "my shop")
        self.assertEqual(self.folder(f"{self.base}/my\\ shop"), self.base / "my shop")
        with mock.patch.object(where, "USUAL", str(self.base / "usual")):
            self.assertEqual(self.folder(""), self.base / "usual")

    def test_a_folder_that_will_not_do_is_asked_for_again(self):
        (self.base / "file").write_text("x")
        self.assertEqual(self.folder(str(self.base / "file"), str(HOME), str(HOME / "docs"), str(self.base / "ok")), self.base / "ok")

    def test_a_folder_with_other_files_is_taken_only_after_a_yes(self):
        (self.base / "photos").mkdir()
        (self.base / "photos" / "a.jpg").write_text("x")
        photos = str(self.base / "photos")
        self.assertEqual(self.folder(photos, "", photos, "y"), self.base / "photos")

    def test_a_command_that_makes_no_root_wants_one_that_is_there(self):
        root = self.root("mine")
        self.assertEqual(self.folder(str(self.base / "none"), str(root), command="check"), root)

    def test_who_leaves_the_question_changes_nothing(self):
        with mock.patch.object(where, "folder_of", side_effect=KeyboardInterrupt), mock.patch("sys.stderr"):
            self.assertEqual(efex.main(["start"]), 130)


class TestBusiness(EfexBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init", "--title", "workspace")
        self.file = self.root / "AGENTS.md"

    def written(self, text):
        with mock.patch("sys.stdin", mock.Mock(read=lambda: text)):
            return self.run_cli("business", "--write")

    def test_a_new_root_knows_nothing_of_the_business(self):
        self.assertEqual(agents_file.business(self.root), "")
        self.assertIn("Nobody has said", self.run_cli("business")[1])

    def test_what_the_user_says_stands_where_every_agent_reads_it_and_nothing_else_changes(self):
        before = self.file.read_text()
        self.assertEqual(self.written("**What we do:** A café \\1.\n\n# Hours\nTuesday to Sunday")[0], 0)
        self.assertEqual(agents_file.business(self.root), "**What we do:** A café \\1.\n\n### Hours\nTuesday to Sunday")
        self.run_cli("link")  # efex writes its blocks again
        self.assertIn("### Hours", self.file.read_text())
        self.assertEqual(self.written("")[0], 0)
        self.assertEqual(self.file.read_text(), before)

    def test_what_stands_after_the_section_stays(self):
        self.file.write_text(self.file.read_text() + "\n## House rules\n\nNo dogs.\n")
        self.written("A café.")
        self.written("A bakery.")
        text = self.file.read_text()
        self.assertEqual((text.count("## The business"), "A café." in text), (1, False))
        self.assertTrue(text.endswith("A bakery.\n\n## House rules\n\nNo dogs.\n"), text[-80:])

    def test_a_file_without_the_section_gets_it(self):
        self.file.write_text("# Ours\n")
        self.written("A café.")
        self.assertEqual(self.file.read_text(), "# Ours\n\n## The business\n\nA café.\n")

    def test_a_mark_of_efex_and_a_text_too_long_are_refused(self):
        self.assertEqual(self.written("x <!-- efex:knowledge")[0], 2)
        self.assertEqual(self.written("x" * (onboarding.LONGEST + 1))[0], 2)

    def test_the_agent_writes_it_line_by_line_and_that_ends_the_setup(self):
        is_open = lambda: json.loads((self.root / "efex.json").read_text())["setup"]["open"]  # noqa: E731
        self.written("")
        self.assertTrue(is_open())
        self.assertEqual(self.run_cli("business", "--write", "--line=**What we do:** A café.", "--line=", "--line=- No dogs")[0], 0)
        self.assertEqual(agents_file.business(self.root), "**What we do:** A café.\n\n- No dogs")
        self.assertFalse(is_open())

    def test_a_new_name_reaches_the_agents_unless_the_user_wrote_another(self):
        self.run_cli("rename", "--title", "Café Morgenrot")
        self.assertTrue(self.file.read_text().startswith("# Café Morgenrot\n"))
        self.assertIn("# The agent of Café Morgenrot\n", (self.root / "_agent" / "AGENTS.md").read_text())
        self.file.write_text("# My own words\n")
        self.run_cli("rename", "--title", "Other")
        self.assertEqual(self.file.read_text(), "# My own words\n")

    def test_the_setup_is_offered_till_it_is_done_and_never_to_an_older_root(self):
        shown = lambda: json.loads(self.run_cli("view", "apps")[1])["setup"]  # noqa: E731
        self.assertTrue(shown())
        self.assertEqual(self.run_cli("setup", "--done")[0], 0)
        self.assertFalse(shown())
        listed = json.loads((self.root / "efex.json").read_text())
        del listed["setup"]
        (self.root / "efex.json").write_text(json.dumps(listed))
        self.assertFalse(shown())


class TestAssistants(unittest.TestCase):
    def said(self, kind, code, out="", err=""):
        with mock.patch("host.agents.agent.subprocess.run", return_value=subprocess.CompletedProcess([], code, out, err)):
            return kind().signed_in()

    def test_claude_code_says_whether_somebody_is_signed_in(self):
        self.assertIs(self.said(ClaudeCode, 0, '{\n  "loggedIn": true\n}'), True)
        self.assertIs(self.said(ClaudeCode, 1, '{\n  "loggedIn": false\n}'), False)
        self.assertIsNone(self.said(ClaudeCode, 1, "error: unknown command 'auth'"))

    def test_codex_says_whether_somebody_is_signed_in(self):
        self.assertIs(self.said(Codex, 0, "", "Logged in using ChatGPT"), True)
        self.assertIs(self.said(Codex, 1, "", "Not logged in"), False)
        self.assertIsNone(self.said(Codex, 2, "", "unknown"))

    def test_one_that_does_not_answer_is_no_error(self):
        with mock.patch("host.agents.agent.subprocess.run", side_effect=subprocess.TimeoutExpired("claude", 1)):
            self.assertIsNone(ClaudeCode().signed_in())

    def test_the_choice_left_open_passes_over_one_nobody_signed_in_to(self):
        claude, codex = ClaudeCode(), Codex()
        with mock.patch.object(ClaudeCode, "available", return_value=True), mock.patch.object(Codex, "available", return_value=True), \
             mock.patch.object(ClaudeCode, "signed_in", return_value=False) as asked, mock.patch.object(Codex, "signed_in", return_value=True):
            router = RoundRobin()
            self.assertEqual([router.pick([claude, codex]) for _ in range(3)], [codex] * 3)
            asked.return_value = True  # the person signed in meanwhile
            self.assertEqual({router.pick([claude, codex]).name for _ in range(2)}, {"claude", "codex"})
        with mock.patch.object(ClaudeCode, "available", return_value=True), mock.patch.object(ClaudeCode, "signed_in", return_value=False):
            self.assertIsInstance(RoundRobin().pick([ClaudeCode()]), ClaudeCode)

    def test_one_that_is_not_installed_is_shown_with_the_way_to_it(self):
        with mock.patch.object(ClaudeCode, "available", return_value=False), mock.patch.object(Codex, "available", return_value=False):
            found = onboarding.assistants((ClaudeCode, Codex))
        self.assertEqual([(one["installed"], one["signed_in"], one["get"].startswith("https://")) for one in found], [(False, False, True)] * 2)


@unittest.skipUnless(testing, "FastAPI and uvicorn are not installed")
class TestFirstAccount(unittest.TestCase):
    def setUp(self):
        self.accounts = Accounts(Path(self.enterContext(tempfile.TemporaryDirectory())) / "accounts.sqlite")
        host = Host(testing.KEY, {}, Transcriber(None, None, None), access=testing.test_access(self.accounts))
        self.caller = testing.served(self, host, self.accounts, first="the-link")

    def begin(self, key="the-link", name="anna", password=PHRASE, **given):
        return self.caller.call("/auth/first", {"key": key, "name": name, "password": password}, **given)

    def test_the_link_makes_one_administrator_who_is_signed_in(self):
        self.assertEqual(json.loads(self.caller.call("/auth/first")[1]), {"open": True})
        status, _, response = self.begin()
        self.assertEqual(status, 200)
        self.caller.cookie = response.getheader("Set-Cookie").split(";")[0]
        self.assertEqual(json.loads(self.caller.call("/auth/me")[1]), {"name": "anna", "admin": True})
        self.assertEqual(json.loads(self.caller.call("/auth/first")[1]), {"open": False})
        self.assertEqual(self.begin(name="ben")[0], 409)

    def test_without_the_link_nobody_makes_an_account(self):
        for key in ("", "guessed", "ü"):
            self.assertEqual(self.begin(key=key)[0], 403)
        self.assertEqual(self.begin(origin=False)[0], 403)
        self.assertEqual(self.accounts.names(), [])

    def test_a_password_too_short_leaves_the_link_as_it_was(self):
        self.assertEqual(self.begin(password="short")[0], 400)
        self.assertEqual(self.begin()[0], 200)

    def test_the_link_works_once_even_after_the_account_is_gone(self):
        self.begin()
        self.accounts.remove("anna")
        self.assertEqual(self.begin()[0], 403)


if __name__ == "__main__":
    unittest.main()
