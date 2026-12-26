"""The limits SECURITY.md promises, attacked one after the other: what an agent may read, which commands need a person,
who an agent of the host is, and whose a chat is. Each test is an attempt that has to fail."""
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from test_desk import HOME, DeskBase

import file_commands  # noqa: E402
import person  # noqa: E402
from chats import SHARED, Chats  # noqa: E402
from closed import closed  # noqa: E402
from desk import Inbox  # noqa: E402
from host import HostError  # noqa: E402
from host.access import AGENT  # noqa: E402
from host.accounts import Accounts  # noqa: E402
from host.agents import KINDS, Brief  # noqa: E402
from host.answers import Answers  # noqa: E402
from host.api import handle  # noqa: E402
from host.core import Request  # noqa: E402
from root import Mount, Root, RootError  # noqa: E402


class TestWhatAnAgentMayRead(DeskBase):
    def mounts(self, **folders):
        self.root.save("Agency", [Mount(name, f"_skills/{name}", folder) for name, folder in folders.items()])
        return self.root.folder.resolve()

    def test_an_agent_of_an_app_reads_no_other_app_and_nothing_efex_keeps_closed(self):
        folder = self.mounts(crm="crm", blog="blog", notes="crm/notes")
        shut = closed(self.root)("crm")
        self.assertIn(folder / "blog", shut)
        for kept in ("efex.sqlite", "efex.sqlite-wal", "accounts.sqlite", "_backups"):
            self.assertIn(folder / kept, shut)
        self.assertNotIn(folder / "crm", shut)
        self.assertNotIn(folder / "crm" / "notes", shut)  # it lies in the app's own folder
        self.assertNotIn(folder / "context", shut)

    def test_the_key_of_the_vault_is_closed_to_every_agent(self):
        folder = self.mounts(crm="crm")
        with mock.patch.dict(os.environ, {"EFEX_KEYS": str(folder / "keys")}):
            self.assertEqual(closed(self.root)("efex"), [folder / "keys"])
            self.assertIn(folder / "keys", closed(self.root)("crm"))

    def test_the_second_place_of_the_backups_is_closed_too(self):
        self.mounts(crm="crm")
        disk = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.root.keep("backups", {"every": "day", "to": str(disk)})
        self.assertIn(disk, [path.parent for path in closed(self.root)("crm")])

    def test_the_key_is_not_carried_into_the_context(self):
        folder = self.mounts(crm="crm")
        (folder / "keys").mkdir()
        (folder / "keys" / "a.key").write_text("00")
        (folder / "link").symlink_to(folder / "keys" / "a.key")
        with mock.patch.dict(os.environ, {"EFEX_KEYS": str(folder / "keys")}):
            for source in ("keys/a.key", "link", "efex.sqlite"):
                with self.subTest(source), self.assertRaisesRegex(RootError, "kept closed"):
                    file_commands.added(self.root, SimpleNamespace(source=str(folder / source), folder="", name=""))

    def test_an_app_added_later_is_closed_at_the_next_start_of_the_agent(self):
        folder = self.mounts(crm="crm")
        shut = closed(self.root)
        brief = Brief("tool", closed=lambda: tuple(shut("crm")))
        claude, codex = (kind.briefed(brief) for kind in KINDS[:2])
        self.assertNotIn(str(folder / "blog"), " ".join([*claude.command("", ""), *codex.command("", "")]))
        self.mounts(crm="crm", blog="blog")
        rules = claude.command("s-1", "")
        self.assertIn(f"Read(/{folder / 'blog'}/**)", rules[rules.index("--disallowedTools"):])
        self.assertIn(f"{json.dumps(str(folder / 'blog'))} = \"deny\"", " ".join(codex.command("s-1", "")))

    def test_codex_keeps_its_other_folders_and_the_network_in_the_profile(self):
        codex = KINDS[1].briefed(Brief(network=True, writable=("/w",), closed=lambda: ("/other",)))
        line = codex.command("", "")
        self.assertIn('permissions.host.filesystem={"/w" = "write", "/other" = "deny"}', line)
        self.assertIn("permissions.host.network.enabled=true", line)
        self.assertNotIn("default_permissions", " ".join(KINDS[1].briefed(Brief()).command("", "")))  # nothing is closed: as before


class TestWhatNeedsAPerson(DeskBase):
    def ask(self, command, chat="c1", **given):
        person.asked(self.root, SimpleNamespace(command=command, **given), [command, "x"], {"HOST_CHAT": chat} if chat else {})

    def answered(self, answer):
        """Somebody at the inbox, who answers the first question that comes."""
        def work():
            until = time.monotonic() + 5
            while time.monotonic() < until and not self.inbox.open():
                time.sleep(0.02)
            for item in self.inbox.open():
                self.inbox.answer(item["id"], answer)
        watcher = threading.Thread(target=work)
        watcher.start()
        self.addCleanup(watcher.join)

    def test_an_agent_takes_no_skill_in_without_a_yes(self):
        self.answered(Inbox.NO)
        with self.assertRaisesRegex(RootError, "needs the yes of a person"):
            self.ask("add")
        self.assertIn("efex add x", self.inbox.get(1)["detail"])

    def test_with_a_yes_it_goes_on(self):
        self.answered(Inbox.YES)
        self.ask("store-add")

    def test_a_person_is_not_asked_and_neither_is_who_only_looks(self):
        self.ask("add", chat="")
        self.ask("note-add")
        self.ask("users", action="list")
        self.ask("usage", limit=None)
        self.ask("backup-plan", every=None, at=None, keep=None, to=None)
        self.assertEqual(self.inbox.open(), [])

    def test_an_agent_does_not_give_itself_its_own_yes(self):
        waits, notice = self.inbox.add("permission", "efex", "May it?", "x"), self.inbox.add("notice", "efex", "Done", "x")
        for env in ({"HOST_CHAT": "c1"}, {"HOST_USER": AGENT}):  # by its shell, or by the host's key
            with self.assertRaisesRegex(RootError, "Only a person"):
                person.asked(self.root, SimpleNamespace(command="answer", number=waits), [], env)
        person.asked(self.root, SimpleNamespace(command="answer", number=notice), [], {"HOST_CHAT": "c1"})
        person.asked(self.root, SimpleNamespace(command="answer", number=waits), [], {"HOST_USER": "anna"})

    def test_an_empty_folder_is_no_way_around_the_question(self):
        with self.assertRaisesRegex(RootError, "no workspace"):
            person.asked(Root(self.root.folder / "nowhere"), SimpleNamespace(command="skill-check"), [], {"HOST_CHAT": "c1"})

    def test_every_command_that_asks_exists(self):
        import efex
        self.assertEqual(set(person.ASKED) - set(efex.GUIDE), set())

    def test_the_command_line_itself_asks(self):
        """As an agent runs it: a process of its own, with the chat in its environment."""
        self.answered(Inbox.NO)
        done = subprocess.run([sys.executable, str(HOME / "scripts" / "efex.py"), "--root", str(self.root.folder), "vault-remove", "google"],
                              capture_output=True, text=True, timeout=60, env={**os.environ, "HOST_CHAT": "c1"})
        self.assertEqual((done.returncode, "needs the yes of a person" in done.stderr), (2, True))


class TestWhoAnAgentIs(unittest.TestCase):
    def setUp(self):
        self.accounts = Accounts(Path(self.enterContext(tempfile.TemporaryDirectory())) / "accounts.sqlite")

    def test_no_account_takes_the_name_of_the_agents(self):
        with self.assertRaisesRegex(HostError, "its own agents"):
            self.accounts.add(AGENT, "a phrase that is long")
        self.assertEqual(self.accounts.names(), [])


class FakeKept:
    def __init__(self):
        self.done = []

    def answer(self, chat, *_):
        self.done.append(("answer", chat))
        return True

    def stop(self, chat):
        self.done.append(("stop", chat))
        return True

    end = stop


class TestWhoseAChatIs(DeskBase):
    def call(self, path, user, chat, headers=None):
        body = {"chat": chat, "id": "r1", "allow": True, "name": "plan.pdf"}
        request = Request("POST", path, {}, headers or {}, None, 10, lambda: body, False, user)
        return handle(self.host, self.mount, request)

    def test_nobody_answers_stops_or_opens_in_the_chat_of_another(self):
        chats = Chats(self.desk)
        chats.begin("c1", "anna", "auto", "Hello", [])
        chats.begin("run-1", SHARED, "auto", "Hello", [])
        attachments = SimpleNamespace(clear=lambda chat: None, paths=lambda chat, names: [], save=lambda *given: "plan.pdf")
        self.mount = SimpleNamespace(name="efex", chat=FakeKept(), attachments=attachments)
        self.host = SimpleNamespace(keeper=chats)
        for path in ("chat/answer", "chat/stop", "chat/end", "chat/file", "chat/attach"):
            with self.subTest(path), self.assertRaisesRegex(HostError, "another account"):
                self.call(path, "ben", "c1", {"x-chat": "c1"})
        self.assertEqual(self.mount.chat.done, [])
        body = {"chat": "c1", "message": "go on", "for": "x"}  # as if an agent worked for another chat
        with self.assertRaisesRegex(HostError, "another account"):
            handle(SimpleNamespace(keeper=chats, answers=Answers()), self.mount, Request("POST", "chat", {}, {}, None, 10, lambda: body, False, "ben"))
        self.call("chat/answer", "anna", "c1")
        self.call("chat/stop", "ben", "run-1")  # a run belongs to everybody
        self.call("chat/stop", "ben", "new")    # and a chat nobody began yet to whoever begins it
        self.assertEqual(self.mount.chat.done, [("answer", "c1"), ("stop", "run-1"), ("stop", "new")])


if __name__ == "__main__":
    unittest.main()
