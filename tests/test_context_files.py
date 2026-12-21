"""The files of the context: documents as they came, in context/files/ of the root, kept without versions and
reached through the command line and the files of the workspace's contract."""
import json
import tempfile
import unittest
from pathlib import Path

from test_efex import EfexBase


class TestContextFiles(EfexBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.base = self.root / "context" / "files"
        self.outside = Path(tempfile.mkdtemp())
        self.lease = self.outside / "Mietvertrag.pdf"
        self.lease.write_bytes(b"%PDF-1.4 lease")

    def add(self, *more):
        code, out, err = self.run_cli("file-add", "--from", str(self.lease), *more)
        self.assertEqual(code, 0, err)
        return out.strip().removeprefix("File added: ")

    def test_a_file_is_copied_in_and_a_taken_name_gets_a_number(self):
        self.assertEqual(self.add("--folder", "Verträge"), "Verträge/Mietvertrag.pdf")
        self.assertEqual(self.add("--folder", "Verträge"), "Verträge/Mietvertrag-2.pdf")
        self.assertEqual(self.add("--name", "Lease 2027.pdf"), "Lease 2027.pdf")
        self.assertEqual(((self.base / "Verträge" / "Mietvertrag.pdf").read_bytes(), self.lease.exists()), (b"%PDF-1.4 lease", True))
        out = self.run_cli("file-list")[1]
        self.assertIn("Verträge/Mietvertrag-2.pdf  (14 B, ", out)
        self.assertIn("3 file(s)", out)
        self.assertIn("1 file(s)", self.run_cli("file-list", "--text", "lease")[1])

    def test_a_page_lists_one_folder_and_opens_a_file_by_its_path(self):
        self.add("--folder", "Verträge")
        (self.base / ".DS_Store").write_text("hidden")
        top = json.loads(self.run_cli("view", "files")[1])
        self.assertEqual((top["folders"], top["files"]), ([{"name": "Verträge", "title": "Verträge"}], []))
        inner = json.loads(self.run_cli("view", "files", "--folder", "Verträge")[1])["files"]
        self.assertEqual([(entry["name"], entry["title"], entry["size"]) for entry in inner], [("Verträge/Mietvertrag.pdf", "Mietvertrag.pdf", 14)])
        found = json.loads(self.run_cli("file-path", "Verträge/Mietvertrag.pdf")[1])["path"]
        self.assertEqual(Path(found), self.base / "Verträge" / "Mietvertrag.pdf")
        self.assertEqual(json.loads(self.run_cli("file-path", "--file=Verträge/Mietvertrag.pdf")[1])["path"], found)  # as the host names it
        self.assertIn("Name the file", self.run_cli("file-path")[2])

    def test_a_name_never_leads_out_of_the_files(self):
        (self.root / "secret.txt").write_text("no")
        for name in ("../../secret.txt", "../notes", "/etc/hosts", ".DS_Store", "/"):
            code, _, err = self.run_cli("file-path", name)
            self.assertEqual((code, "No file" in err), (2, True), name)
        self.assertIn("A folder lies", self.run_cli("file-add", "--from", str(self.lease), "--folder", "../out")[2])
        self.assertIn("no dot in front", self.run_cli("file-add", "--from", str(self.lease), "--name", ".hidden")[2])
        self.assertFalse((self.root / "context" / "out").exists())

    def test_a_file_is_moved_renamed_and_removed_and_its_folders_stay(self):
        self.add("--folder", "Verträge")
        self.assertIn("is now Archiv/Mietvertrag.pdf", self.run_cli("file-move", "Verträge/Mietvertrag.pdf", "--to", "Archiv")[1])
        self.assertIn("is now Archiv/Alt.pdf", self.run_cli("file-move", "Archiv/Mietvertrag.pdf", "--name", "Alt.pdf")[1])
        self.assertIn("it is gone", self.run_cli("file-remove", "Archiv/Alt.pdf")[1])
        self.assertEqual(sorted(entry.name for entry in self.base.iterdir()), ["Archiv", "Verträge"])  # a folder is kept, empty or not
        self.assertEqual(self.run_cli("file-remove", "Archiv/Alt.pdf")[0], 2)

    def test_folders_are_made_and_removed_and_a_page_reads_them_as_a_tree(self):
        self.assertEqual(self.run_cli("file-folder-add", "--folder", "Verträge/2027")[1], "Folder there: Verträge/2027\n")
        self.add("--folder", "Verträge")
        tree = json.loads(self.run_cli("view", "shelf")[1])
        self.assertEqual((tree["folders"], [(entry["name"], entry["folder"]) for entry in tree["files"]]),
                         (["Verträge", "Verträge/2027"], [("Verträge/Mietvertrag.pdf", "Verträge")]))
        self.assertIn("removed with 1 file(s)", self.run_cli("file-folder-remove", "--folder", "Verträge")[1])
        self.assertEqual(list(self.base.iterdir()), [])
        for wrong in ("", "../notes", "Nichts"):
            self.assertEqual(self.run_cli("file-folder-remove", "--folder", wrong)[0], 2, wrong)
        self.assertTrue((self.root / "context" / "notes").is_dir())

    def test_files_are_no_notes_and_keep_no_versions(self):
        self.add()
        self.assertEqual(json.loads(self.run_cli("view", "notes")[1])["notes"], [])
        self.assertFalse((self.base / ".git").exists())
        self.assertEqual(self.run_cli("check")[:2], (0, "context: ok\n"))


if __name__ == "__main__":
    unittest.main()
