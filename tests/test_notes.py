"""The notes of the context of a root: notes as Markdown files that link to each other, kept through the command line."""
import io
import json
import unittest
from unittest import mock

from test_efex import EfexBase


class NotesBase(EfexBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.base = self.root / "context" / "notes"

    def note(self, title, text="", *more):
        """A new note; returns its id."""
        code, out, err = self.run_cli("note-add", "--title", title, "--text", text, *more)
        self.assertEqual(code, 0, err)
        return out.split()[1]

    def view(self, *what):
        return json.loads(self.run_cli("view", *what)[1])

    def open_notes(self):
        return [line.strip() for line in self.run_cli("check")[1].splitlines() if line.startswith("  NOTE")]


class TestNotes(NotesBase):
    def test_a_note_is_a_markdown_file_named_by_its_title(self):
        number = self.note("Rechnungen werden nach 14 Tagen gemahnt", "Die erste Mahnung geht automatisch raus.", "--folder", "Finanzen")
        file = self.base / "Finanzen" / "Rechnungen werden nach 14 Tagen gemahnt.md"
        self.assertEqual(file.read_text(encoding="utf-8"), "Die erste Mahnung geht automatisch raus.\n")
        found = self.view("note", number)
        self.assertEqual((found["title"], found["content"], found["folder"]),
                         ("Rechnungen werden nach 14 Tagen gemahnt", "Die erste Mahnung geht automatisch raus.", "Finanzen"))

    def test_a_file_put_there_by_hand_is_a_note_and_hidden_folders_are_not(self):
        (self.base / ".obsidian").mkdir()
        (self.base / ".obsidian" / "Plugin.md").write_text("x")
        (self.base / "Von Hand.md").write_text("Siehe [[Anderes]].\n", encoding="utf-8")
        (self.base / "bild.png").write_bytes(b"x")
        self.assertEqual([n["title"] for n in self.view("notes")["notes"]], ["Von Hand"])
        self.assertIn("Siehe [[Anderes]].", self.run_cli("note-show", "von hand")[1])

    def test_a_title_is_there_once_whatever_its_case_and_its_folder(self):
        self.note("Mahnwesen", "", "--folder", "Finanzen")
        code, _, err = self.run_cli("note-add", "--title", "mahnwesen", "--text", "again", "--folder", "Vertrieb")
        self.assertEqual(code, 2)
        self.assertIn("extend that note instead", err)

    def test_a_title_can_neither_break_a_link_nor_leave_the_folder(self):
        for title in ("A [b]", "A|b", "A#b", "  ", "../x", "a/b", ".hidden", "a:b"):
            self.assertEqual(self.run_cli("note-add", "--title", title, "--text", "x")[0], 2, title)
        self.assertEqual(list(self.root.parent.glob("*.md")), [])

    def test_a_note_is_named_by_its_exact_title_or_its_id(self):
        number = self.note("Mahnwesen", "Alles zu Mahnungen.")
        self.assertIn("Alles zu Mahnungen.", self.run_cli("note-show", number)[1])
        self.assertIn("Alles zu Mahnungen.", self.run_cli("note-show", "mahnwesen")[1])
        self.assertEqual(self.run_cli("note-show", "Anderes")[0], 2)

    def test_search_wants_every_word_and_puts_titles_first(self):
        self.note("Zahlungsziel", "Vierzehn Tage netto.")
        self.note("Mahnwesen", "Nach dem Zahlungsziel wird gemahnt.")
        self.note("Urlaub", "Im August.")
        self.assertEqual([n["title"] for n in self.view("search", "--text", "zahlungsziel")["notes"]], ["Zahlungsziel", "Mahnwesen"])
        self.assertEqual([n["title"] for n in self.view("search", "--text", "zahlungsziel gemahnt")["notes"]], ["Mahnwesen"])
        self.assertEqual(self.view("search", "--text", "nichts davon")["notes"], [])
        self.assertIn("Mahnwesen\n    Nach dem Zahlungsziel wird gemahnt.", self.run_cli("note-search", "--text", "gemahnt")[1])

    def test_a_removed_note_is_gone_with_its_file(self):
        number = self.note("Mahnwesen")
        self.assertEqual(self.run_cli("note-remove", number)[0], 0)
        left = [path.name for path in self.base.iterdir() if not path.name.startswith(".")]  # its past stays, out of sight
        self.assertEqual((self.view("notes")["notes"], left), ([], []))

    def test_a_note_is_written_line_by_line_or_from_the_input(self):
        self.run_cli("note-add", "--title", "A", "--line=# A", "--line=", "--line=- item", "--line=---")
        self.assertEqual(self.view("note", "A")["content"], "# A\n\n- item\n---")
        with mock.patch("sys.stdin", io.StringIO("from the input")):
            self.run_cli("note-write", "A")
        self.assertEqual(self.view("note", "A")["content"], "from the input")

    def test_a_folder_that_is_no_root_says_so(self):
        self.root = self.root.parent / "none"
        self.assertEqual(self.view("notes")["initialized"], False)
        self.assertEqual(self.run_cli("note-list")[0], 2)


class TestLinks(NotesBase):
    def setUp(self):
        super().setUp()
        self.overview = self.note("Mahnwesen", "- [[Rechnungen werden nach 14 Tagen gemahnt]]")
        self.detail = self.note("Rechnungen werden nach 14 Tagen gemahnt", "Gehört zu: [[mahnwesen|Übersicht]]. Siehe [[Zahlungsziel#Fristen]].")

    def test_links_and_what_links_back_come_from_the_text(self):
        found, named = self.view("note", self.detail), [{"id": self.overview, "title": "Mahnwesen"}]
        self.assertEqual((found["links"], found["backlinks"], found["missing"]), (named, named, ["Zahlungsziel"]))

    def test_a_link_to_nothing_becomes_a_link_once_the_note_is_written(self):
        self.note("Zahlungsziel", "Vierzehn Tage. Siehe [[Mahnwesen]].")
        self.assertEqual(self.view("note", self.detail)["missing"], [])
        self.assertEqual(self.run_cli("check")[:2], (0, "context: ok\n"))

    def test_a_new_title_renames_the_file_and_is_followed_by_every_link(self):
        out = self.run_cli("note-rename", self.overview, "--title", "Mahnungen")[1]
        self.assertTrue((self.base / "Mahnungen.md").is_file() and not (self.base / "Mahnwesen.md").exists())
        self.assertIn("[[Mahnungen|Übersicht]]", self.view("note", self.detail)["content"])
        self.assertEqual(self.view("note", self.detail)["links"], [{"id": out.split()[1], "title": "Mahnungen"}])
        self.assertEqual(self.run_cli("note-rename", "Mahnungen", "--title", "rechnungen werden nach 14 tagen gemahnt")[0], 2)

    def test_the_graph_has_a_point_per_note_and_per_gap_and_a_line_per_link(self):
        graph = self.view("graph")
        self.assertEqual([(n["title"], n["weight"], n["missing"]) for n in graph["nodes"]],
                         [("Mahnwesen", 2, False), ("Rechnungen werden nach 14 Tagen gemahnt", 2, False), ("Zahlungsziel", 1, True)])
        self.assertEqual(sorted(graph["lines"]), sorted([[self.overview, self.detail], [self.detail, self.overview], [self.detail, "?zahlungsziel"]]))

    def test_check_names_what_breaks_the_rules(self):
        self.note("Allein", "Ohne Verbindung.")
        self.note("Lang", "[[Mahnwesen]]\n" + "Zeile\n" * 201)
        (self.base / "Doppelt").mkdir()
        (self.base / "Doppelt" / "lang.md").write_text("[[Mahnwesen]]")
        code, out, _ = self.run_cli("check")
        self.assertEqual(code, 1)
        self.assertIn("  NOTE Allein: stands alone", out)
        self.assertIn("  NOTE Rechnungen werden nach 14 Tagen gemahnt: links to [[Zahlungsziel]], which does not exist", out)
        self.assertIn("  NOTE Lang: has 202 lines", out)
        self.assertIn("is there 2 times", out)
        self.assertIn("Allein", self.run_cli("note-list", "--alone")[1])

    def test_sidebar_issues_follow_edits_and_match_the_check(self):
        number = self.note("Entwurf", "[[Plan#Start|Details]]\n" + "Zeile\n" * 200)
        issues = self.view("notes")["issues"]
        self.assertEqual(len(issues), len(self.open_notes()))
        self.assertEqual([i for i in issues if i.get("id") == number], [
            {"id": number, "title": "Entwurf", "kind": "missing", "target": "Plan"},
            {"id": number, "title": "Entwurf", "kind": "alone"},
            {"id": number, "title": "Entwurf", "kind": "long", "lines": 201, "limit": 200},
        ])
        self.run_cli("note-write", number, "--text", "[[Mahnwesen]]\n" + "Zeile\n" * 199)
        self.assertFalse(any(i.get("id") == number for i in self.view("notes")["issues"]))

    def test_ambiguous_titles_show_paths_without_an_edit_link(self):
        self.note("Plan", "[[Mahnwesen]]")
        (self.base / "Archiv").mkdir()
        (self.base / "Archiv" / "plan.md").write_text("[[Alt]]")
        issues = [i for i in self.view("notes")["issues"] if i["title"].lower() == "plan"]
        self.assertEqual(issues, [
            {"title": "Plan", "kind": "duplicate", "paths": ["Plan.md", "Archiv/plan.md"]},
            {"title": "plan", "folder": "Archiv", "kind": "missing", "target": "Alt"},
        ])

    def test_one_note_alone_is_no_fault(self):
        self.run_cli("note-remove", self.detail)
        self.run_cli("note-write", self.overview, "--text", "Nur diese eine.")
        self.assertEqual(self.open_notes(), [])
        self.assertEqual(self.view("notes")["issues"], [])


class TestFolders(NotesBase):
    def folders(self):
        return self.view("notes")["folders"]

    def place(self, title):
        return self.view("note", title)["folder"]

    def test_a_folder_is_added_with_the_folders_above_it_and_stays_when_empty(self):
        self.run_cli("folder-add", "--folder", " Finance / Dunning ")
        self.assertEqual((self.folders(), (self.base / "Finance" / "Dunning").is_dir()), (["Finance", "Finance/Dunning"], True))

    def test_a_note_is_moved_to_another_folder_or_to_the_top(self):
        self.note("Reminder", "text", "--folder", "Finance/Dunning")
        self.run_cli("note-move", "Reminder", "--to", "Sales")
        self.assertEqual((self.place("Reminder"), self.folders()), ("Sales", ["Finance", "Finance/Dunning", "Sales"]))
        self.run_cli("note-move", "Reminder", "--to", "")
        self.assertEqual((self.place("Reminder"), (self.base / "Reminder.md").is_file()), ("", True))

    def test_a_folder_is_one_folder_whatever_case_it_is_written_in(self):
        self.run_cli("folder-add", "--folder", "Finance")
        self.note("A", "", "--folder", "finance/Dunning")
        self.assertEqual((self.place("A"), self.folders()), ("Finance/Dunning", ["Finance", "Finance/Dunning"]))

    def test_renaming_a_folder_takes_its_notes_and_folders_with_it(self):
        self.note("A", "", "--folder", "Finance/Dunning")
        self.run_cli("folder-rename", "--folder", "Finance", "--to", "Money/Books")
        self.assertEqual((self.place("A"), self.folders()), ("Money/Books/Dunning", ["Money", "Money/Books", "Money/Books/Dunning"]))

    def test_a_folder_cannot_go_into_itself_or_onto_one_that_exists(self):
        self.run_cli("folder-add", "--folder", "Finance/Dunning")
        self.run_cli("folder-add", "--folder", "Sales")
        self.assertEqual(self.run_cli("folder-rename", "--folder", "Finance", "--to", "Finance/Dunning/Finance")[0], 2)
        self.assertEqual(self.run_cli("folder-rename", "--folder", "Finance", "--to", "sales")[0], 2)
        self.assertEqual(self.run_cli("folder-remove", "--folder", "Nowhere")[0], 2)

    def test_removing_a_folder_removes_its_folders_and_notes_and_nothing_beside_it(self):
        self.note("A", "", "--folder", "Finance/Dunning/Old")
        self.note("B", "", "--folder", "finance/dunning")
        self.note("C", "see [[A]]", "--folder", "Finance")
        self.note("D", "", "--folder", "Finance/Dunning 2")  # a name that only begins the same
        self.assertIn("removed with 2 note(s)", self.run_cli("folder-remove", "--folder", "Finance/Dunning")[1])
        self.assertEqual(([n["title"] for n in self.view("notes")["notes"]], self.folders()), (["C", "D"], ["Finance", "Finance/Dunning 2"]))
        self.assertEqual(self.view("note", "C")["missing"], ["A"])

    def test_a_name_that_could_leave_the_knowledge_base_is_refused(self):
        for folder in ("a:b", "../x", "/", ".git"):
            self.assertEqual(self.run_cli("folder-add", "--folder", folder)[0], 2, folder)
        self.assertEqual(self.run_cli("folder-remove", "--folder", "..")[0], 2)
        self.assertTrue(self.root.is_dir())


if __name__ == "__main__":
    unittest.main()
