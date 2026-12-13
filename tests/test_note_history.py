"""The past of the notes of the context: every change is a version, with who it was, and a note is put back to one."""
import os
import shutil
import unittest
from unittest import mock

from test_notes import NotesBase

from note_history import AGENT, OUTSIDE, History


@unittest.skipUnless(shutil.which("git"), "no Git on this computer")
class TestNoteHistory(NotesBase):
    def versions(self, number):
        return self.view("history", number)["versions"]

    def test_every_change_is_a_version_with_who_it_was(self):
        with mock.patch.dict(os.environ, {"HOST_USER": "anna"}):
            number = self.note("Mahnwesen", "Nach 14 Tagen.")
        with mock.patch.dict(os.environ, {"HOST_CHAT": "c1"}):  # a process of the workspace's agent
            self.run_cli("note-write", number, "--text", "Nach 10 Tagen.")
        found = self.versions(number)
        self.assertEqual([(entry["who"], entry["what"]) for entry in found],
                         [(AGENT, f"Note {number} written: Mahnwesen"), ("anna", f"Note {number} added: Mahnwesen")])
        shown = self.view("version", number, "--text", found[0]["version"][:12])
        self.assertEqual((shown["content"].strip(), "-Nach 14 Tagen." in shown["changed"], "+Nach 10 Tagen." in shown["changed"]), ("Nach 10 Tagen.", True, True))
        self.assertIn(f"{AGENT}: Note {number} written: Mahnwesen", self.run_cli("note-history", "Mahnwesen")[1])

    def test_a_note_is_put_back_to_a_version_and_what_it_was_stays_one(self):
        number = self.note("Mahnwesen", "Nach 14 Tagen.")
        with mock.patch.dict(os.environ, {"HOST_CHAT": "c1"}):
            self.run_cli("note-write", number, "--text", "Alles falsch.")
        first = self.versions(number)[-1]["version"]
        self.assertEqual(self.run_cli("note-restore", "Mahnwesen", "--to", first[:12])[0], 0)
        self.assertEqual(self.view("note", number)["content"], "Nach 14 Tagen.")
        self.assertEqual(len(self.versions(number)), 3)  # going back lost nothing
        self.assertEqual((self.run_cli("note-restore", "Mahnwesen", "--to", "nonsense")[0], self.run_cli("note-restore", "Mahnwesen")[0]), (2, 2))

    def test_a_note_that_was_removed_comes_back_as_it_last_was(self):
        self.run_cli("note-add", "--title", "Mahnwesen", "--text", "Nach 14 Tagen.", "--folder", "Finanzen")
        self.run_cli("note-remove", "Mahnwesen")
        (gone,) = self.view("removed")["notes"]
        self.assertEqual((gone["title"], gone["folder"], gone["path"]), ("Mahnwesen", "Finanzen", "Finanzen/Mahnwesen.md"))
        self.assertEqual(self.run_cli("note-restore", "Mahnwesen")[0], 0)
        self.assertEqual(((self.base / "Finanzen" / "Mahnwesen.md").read_text().strip(), self.view("removed")["notes"]), ("Nach 14 Tagen.", []))

    def test_what_somebody_changed_with_an_editor_is_a_version_of_its_own(self):
        number = self.note("Mahnwesen", "Nach 14 Tagen.")
        (self.base / "Mahnwesen.md").write_text("Nach 21 Tagen.\n")
        self.note("Zahlungsziel", "30 Tage.")  # the next command of aios finds it
        self.assertEqual([entry["who"] for entry in self.versions(number)][0], OUTSIDE)
        self.assertEqual(len(self.versions(self.view("notes")["notes"][1]["id"])), 1)  # and is not mixed into that command's version

    def test_the_past_of_a_note_follows_it_when_it_is_renamed_and_moved(self):
        number = self.note("Mahnwesen", "Nach 14 Tagen wird gemahnt, die erste Mahnung geht automatisch raus.")
        self.run_cli("note-rename", "Mahnwesen", "--title", "Mahnungen")
        self.run_cli("note-move", "Mahnungen", "--to", "Finanzen")
        found = self.versions(self.view("notes")["notes"][0]["id"])
        self.assertEqual([entry["path"] for entry in found], ["Finanzen/Mahnungen.md", "Mahnungen.md", "Mahnwesen.md"])

    def test_saving_again_and_again_while_typing_is_one_version(self):
        number = self.note("Mahnwesen", "N")
        for text in ("Na", "Nac", "Nach 14 Tagen."):
            self.run_cli("note-write", number, "--text", text)
        self.assertEqual((len(self.versions(number)), self.view("version", number, "--text", self.versions(number)[0]["version"])["content"].strip()), (2, "Nach 14 Tagen."))

    def test_a_pause_or_a_long_stretch_of_writing_begins_a_new_version(self):
        import note_history
        number = self.note("Mahnwesen", "N")
        self.run_cli("note-write", number, "--text", "Na")
        with mock.patch.object(note_history, "PAUSE", note_history.timedelta(0)):  # the last save is long ago
            self.run_cli("note-write", number, "--text", "Nach")
        with mock.patch.object(note_history, "LONGEST", note_history.timedelta(0)):  # the version began long ago
            self.run_cli("note-write", number, "--text", "Nach 14 Tagen.")
        self.assertEqual(len(self.versions(number)), 4)
        self.assertEqual([entry["first"] for entry in self.versions(number)], [False, False, False, True])

    def test_what_an_editor_keeps_for_itself_is_no_version(self):
        (self.base / ".obsidian").mkdir()
        (self.base / ".obsidian" / "workspace.json").write_text("{}")
        self.assertFalse(History(self.base).kept("x", "anna"))


if __name__ == "__main__":
    unittest.main()
