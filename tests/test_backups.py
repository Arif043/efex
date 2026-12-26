"""Backups: every app writes its own copy into a folder efex names, the copies lie in one place, and an app is
brought back from one."""
import json
from datetime import datetime

from test_efex import CONTRACT, EfexBase
from test_host import load_from

import backup_commands  # noqa: E402
from backups import FOLDER  # noqa: E402
from host import HostError  # noqa: E402
from root import Root, RootError  # noqa: E402

# An app that keeps one file, data.txt in its working directory. "broken" in it: its backup fails.
SCRIPT = '''import shutil, sys
from pathlib import Path
work, command = Path(sys.argv[sys.argv.index("--dir") + 1]), sys.argv[3]
where = Path(sys.argv[4].split("=", 1)[1]) if len(sys.argv) > 4 else None
if command == "backup":
    if "broken" in (work / "data.txt").read_text():
        sys.exit("Error: the store is locked")
    shutil.copy(work / "data.txt", where / "data.txt")
    print("Saved.\\nNOTE: one file lies elsewhere")
elif command == "restore":
    if (work / "data.txt").read_text() == "running":
        sys.exit("Error: a run is at work")
    shutil.copy(where / "data.txt", work / "data.txt")
    print("Restored.\\nNOTE: 2 cards are held")
else:
    print("ok")
'''
BACKUP = {"save": ["backup", "--to={folder}"], "restore": ["restore", "--from={folder}"]}
AT = datetime(2026, 12, 22, 10, 15)


class TestContract(EfexBase):
    def test_a_contract_names_both_commands_and_each_takes_the_folder(self):
        app = load_from(self, {**CONTRACT, "backup": BACKUP})
        self.assertEqual((app.backup_save, app.backup_restore), (("backup", "--to={folder}"), ("restore", "--from={folder}")))
        self.assertEqual(load_from(self, CONTRACT).backup_save, ())
        self.assertNotIn("backup", app.extra)
        for bad in ({"save": BACKUP["save"]}, {**BACKUP, "restore": ["restore"]}, {**BACKUP, "save": []}, ["backup"], "backup"):
            with self.assertRaisesRegex(HostError, "backup"):
                load_from(self, {**CONTRACT, "backup": bad})


class BackupBase(EfexBase):
    def setUp(self):
        super().setUp()
        (self.skill / "notes.py").write_text(SCRIPT)
        (self.skill / "app.json").write_text(json.dumps({**CONTRACT, "backup": BACKUP}))
        self.assertEqual(self.run_cli("init")[0], 0)
        self.assertEqual(self.run_cli("add", str(self.skill))[0], 0)
        self.data = self.root / "notes" / "data.txt"
        self.data.write_text("first")
        self.held = Root(self.root)

    def plain(self, name="plain"):
        """A second skill that names no backup."""
        skill = self.skill.parent / name
        skill.mkdir()
        (skill / "notes.py").write_text(SCRIPT)
        (skill / "app.json").write_text(json.dumps({**CONTRACT, "name": name}))
        self.assertEqual(self.run_cli("add", str(skill))[0], 0)


class TestBackups(BackupBase):
    def test_an_app_that_holds_nothing_yet_is_no_failure(self):
        self.data.unlink()
        made = backup_commands.make(self.held, now=AT)
        self.assertEqual([(app["name"], app["state"], app["error"]) for app in made["apps"]], [("notes", "empty", "")])
        (self.root / "notes" / ".store").write_text("kept")  # an app may keep its data under such a name
        self.assertEqual(backup_commands.make(self.held, now=AT)["apps"][0]["state"], "failed")

    def test_every_app_writes_its_copy_into_one_place_and_an_app_without_a_backup_is_named(self):
        self.plain()
        made = backup_commands.make(self.held, now=AT)
        at = self.root / FOLDER / "20261222-101500"
        self.assertEqual((made["id"], made["made"], (at / "notes" / "data.txt").read_text()), ("20261222-101500", "2026-12-22T10:15:00", "first"))
        self.assertEqual([(app["name"], app["state"], app["bytes"]) for app in made["apps"]], [("notes", "saved", 5), ("plain", "none", 0)])
        self.assertEqual(made["workspace"]["state"], "saved")
        self.assertFalse((at / "plain").exists())
        self.assertEqual(backup_commands.make(self.held, now=AT)["id"], "20261222-101500-2")  # the same second: a number
        self.assertEqual([entry["id"] for entry in backup_commands.view(self.held)["backups"]], ["20261222-101500-2", "20261222-101500"])
        self.assertEqual([(app["name"], app["backs"]) for app in backup_commands.view(self.held)["apps"]], [("notes", True), ("plain", False)])

    def test_an_app_is_brought_back_to_its_copy(self):
        made = backup_commands.make(self.held, now=AT)
        self.data.write_text("second")
        code, out, _ = self.run_cli("backup-restore", made["id"], "notes")
        self.assertEqual((code, self.data.read_text()), (0, "first"))
        self.assertIn("notes", out)
        self.data.write_text("third")
        self.assertEqual(json.loads(self.run_cli("backup-restore", made["id"], "--json")[1])["restored"], ["notes"])  # none named: all
        self.assertEqual(self.data.read_text(), "first")

    def test_what_an_app_notes_reaches_the_user_and_the_rest_it_prints_does_not(self):
        made = backup_commands.make(self.held, now=AT)
        self.assertEqual(made["apps"][0]["notes"], ["one file lies elsewhere"])
        self.assertEqual(backup_commands.restore(self.held, made["id"]), {"restored": ["notes"], "notes": {"notes": ["2 cards are held"]}, "failed": {}})
        self.assertIn("notes: 2 cards are held", self.run_cli("backup-restore", made["id"])[1])

    def test_an_app_that_refuses_does_not_keep_the_others_from_being_brought_back(self):
        self.assertEqual(self.run_cli("clone", "notes", "--title", "Other", "--purpose", "Other notes.", "--original-purpose", "Notes.")[0], 0)
        other = self.root / "other" / "data.txt"
        other.write_text("first")
        made = backup_commands.make(self.held, now=AT)
        self.data.write_text("running")
        other.write_text("second")
        done = backup_commands.restore(self.held, made["id"])
        self.assertEqual((done["restored"], list(done["failed"]), self.data.read_text(), other.read_text()), (["other"], ["notes"], "running", "first"))
        code, out, err = self.run_cli("backup-restore", made["id"])  # the command says both, and that it is not all done
        self.assertEqual(code, 2)
        self.assertIn("other", out)
        self.assertIn("a run is at work", err)

    def test_a_backup_in_which_nothing_was_saved_is_not_kept_and_says_why(self):
        self.data.write_text("broken")
        with self.assertRaisesRegex(RootError, "the store is locked"):
            backup_commands.make(self.held, "notes", now=AT)
        self.assertEqual([entry.name for entry in (self.root / FOLDER).iterdir()], [])
        self.plain()
        code, _, err = self.run_cli("backup", "plain")
        self.assertEqual(code, 2)
        self.assertIn("names a backup", err)
        whole = backup_commands.make(self.held, now=AT)  # the whole: what efex keeps is in it, so it is kept
        self.assertEqual((whole["workspace"]["state"], whole["apps"][0]["state"]), ("saved", "failed"))

    def test_an_app_that_fails_is_kept_as_failed_beside_one_that_was_saved(self):
        self.assertEqual(self.run_cli("clone", "notes", "--title", "Other", "--purpose", "Other notes.", "--original-purpose", "Notes.")[0], 0)
        (self.root / "other" / "data.txt").write_text("broken")
        made = backup_commands.make(self.held, now=AT)
        self.assertEqual([(app["name"], app["state"], app["error"]) for app in made["apps"]], [("notes", "saved", ""), ("other", "failed", "the store is locked")])
        with self.assertRaisesRegex(RootError, "no copy of 'other'"):
            backup_commands.restore(self.held, made["id"], "other")

    def test_a_copy_reaches_only_the_app_it_was_made_of(self):
        made = backup_commands.make(self.held, now=AT)
        for wrong in ("20261222-999999", "../notes", "x"):
            with self.assertRaisesRegex(RootError, "No backup"):
                backup_commands.restore(self.held, wrong)
        self.assertEqual(self.run_cli("remove", "notes")[0], 0)
        with self.assertRaisesRegex(RootError, "any more"):
            backup_commands.restore(self.held, made["id"])
        other = self.skill.parent / "other"
        other.mkdir()
        (other / "notes.py").write_text(SCRIPT)
        (other / "app.json").write_text(json.dumps({**CONTRACT, "name": "other", "backup": BACKUP}))
        self.assertEqual(self.run_cli("add", str(other), "--name", "notes", "--workdir", "elsewhere")[0], 0)
        with self.assertRaisesRegex(RootError, "another skill"):
            backup_commands.restore(self.held, made["id"], "notes")

    def test_what_efex_keeps_is_saved_and_brought_back_while_the_apps_and_the_accounts_stay(self):
        import sqlite3
        from desk import Desk, Inbox
        note, accounts = self.root / "context" / "notes" / "Prices.md", self.root / "accounts.sqlite"
        note.write_text("# Prices\n\nfirst")
        Inbox(Desk(self.root)).add("notice", "notes", "Waits", "since the backup", {})
        self.held.keep("calls", {"ring": "on"})
        with sqlite3.connect(accounts) as db:
            db.execute("create table accounts (name text)")
            db.execute("insert into accounts values ('before')")
        made = backup_commands.make(self.held, now=AT)
        kept = self.root / FOLDER / made["id"] / "_workspace"
        self.assertEqual(sorted(entry.name for entry in kept.iterdir()), ["AGENTS.md", "accounts.sqlite", "context", "efex.json", "efex.sqlite"])
        note.write_text("# Prices\n\nsecond")
        (note.parent / "New.md").write_text("# New")
        self.held.keep("calls", {"ring": "off"})
        with Desk(self.root).db() as db:
            db.execute("delete from items")
        with sqlite3.connect(accounts) as db:
            db.execute("update accounts set name = 'now'")
        self.plain()
        code, out, _ = self.run_cli("backup-restore", made["id"], "--workspace", "--json")
        self.assertEqual((code, json.loads(out)["restored"][0]), (0, "the context"))
        self.assertEqual((note.read_text(), (note.parent / "New.md").exists()), ("# Prices\n\nfirst", False))
        self.assertEqual([item["title"] for item in Inbox(Desk(self.root)).open()], ["Waits"])
        self.assertEqual(self.held.setting("calls"), {"ring": "on"})
        self.assertEqual([mount.name for mount in self.held.mounts()], ["notes", "plain"])  # the apps of now stay
        self.assertEqual(sqlite3.connect(accounts).execute("select name from accounts").fetchall(), [("now",)])  # and the accounts
        self.assertTrue((self.root / "notes" / "context" / "notes" / "Prices.md").is_file())  # the app's link still leads there
        self.assertEqual(self.run_cli("backup-restore", made["id"], "notes", "--workspace")[0], 2)
        only = backup_commands.make(self.held, "notes", now=AT)
        self.assertEqual(only["workspace"]["state"], "none")
        with self.assertRaisesRegex(RootError, "no copy of the workspace"):
            backup_commands.restore_workspace(self.held, only["id"])

    def test_the_commands_list_and_remove_and_no_app_works_in_the_backups(self):
        self.assertIn("No backup yet", self.run_cli("backups")[1])
        made = json.loads(self.run_cli("backup", "--json")[1])
        self.assertIn(made["id"], self.run_cli("backups")[1])
        self.assertEqual(json.loads(self.run_cli("view", "backups")[1])["backups"][0]["id"], made["id"])
        self.assertEqual(self.run_cli("backup-remove", made["id"])[0], 0)
        self.assertFalse((self.root / FOLDER / made["id"]).exists())
        self.assertEqual(self.run_cli("backup-remove", made["id"])[0], 2)
        more = self.skill.parent / "more"
        more.mkdir()
        (more / "app.json").write_text(json.dumps({**CONTRACT, "name": "more"}))
        code, _, err = self.run_cli("add", str(more), "--workdir", f"{FOLDER}/more")
        self.assertEqual(code, 2)
        self.assertIn("backups", err)


if __name__ == "__main__":
    import unittest
    unittest.main()
