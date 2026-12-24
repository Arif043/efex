"""What every app of a root shares: the context, notes and files, linked into each app's folder, and what an app's
agent is told about it."""
import json
import re
import tempfile
import unittest
from pathlib import Path

from test_efex import HOME, EfexBase



class TestShared(EfexBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.base = self.root / "context" / "notes"

    def test_a_root_has_a_context_and_agents_md_says_where(self):
        self.assertEqual((self.base.is_dir(), (self.root / "context" / "files").is_dir()), (True, True))
        text = (self.root / "AGENTS.md").read_text()
        self.assertIn("## Context", text)
        self.assertIn("lies in `context/`", text)
        self.assertIn("`context/files/`", text)

    def test_an_app_gets_a_link_that_survives_moving_the_root(self):
        self.assertEqual(self.run_cli("add", str(self.skill), "my-notes")[0], 0)
        self.run_cli("note-add", "--title", "A", "--text", "known")
        link = self.root / "my-notes" / "context"
        self.assertEqual((link.is_symlink(), (link / "notes" / "A.md").read_text()), (True, "known\n"))
        moved = self.root.parent / "moved"
        self.root.rename(moved)
        self.assertEqual((moved / "my-notes" / "context" / "notes" / "A.md").read_text(), "known\n")

    def test_removing_an_app_takes_only_the_link_away(self):
        self.run_cli("add", str(self.skill), "a")
        self.run_cli("note-add", "--title", "A", "--text", "known")
        self.run_cli("remove", "notes")
        self.assertEqual(((self.root / "a").is_dir(), (self.root / "a" / "context").exists(), (self.base / "A.md").is_file()), (True, False, True))

    def test_what_lies_in_the_place_of_the_link_is_left_and_named(self):
        (self.root / "a" / "context").mkdir(parents=True)
        code, out, _ = self.run_cli("add", str(self.skill), "a")
        self.assertEqual(code, 0)
        self.assertIn("is there already and is not the link", out)
        code, out, _ = self.run_cli("check")
        self.assertEqual(code, 1)
        self.assertIn("  The app 'notes' has no link to the context", out)

    def test_link_mends_a_root_made_before_it_had_a_knowledge_base(self):
        self.run_cli("add", str(self.skill), "a")
        (self.root / "a" / "context").unlink()
        self.base.rmdir()
        path = self.root / "AGENTS.md"
        path.write_text(path.read_text().split("<!-- efex:knowledge")[0] + "## The business\n\nWe sell bread.\n")
        self.assertIn("is missing: run 'link'", self.run_cli("check")[1])
        self.assertEqual(self.run_cli("link")[0], 0)
        self.assertEqual((self.root / "a" / "context" / "notes").resolve(), self.base.resolve())
        text = path.read_text()
        self.assertEqual((text.count("## Context"), "We sell bread." in text), (1, True))
        self.assertEqual(self.run_cli("check")[0], 0)

    def test_an_app_cannot_work_inside_the_knowledge_base(self):
        self.assertIn("is the context", self.run_cli("add", str(self.skill), "context/inner")[2])
        self.assertFalse((self.root / "context" / "inner").exists())

    def test_every_agent_of_the_root_reads_how_the_knowledge_base_is_used(self):
        self.run_cli("add", str(self.skill), "a")
        told = (self.root / "AGENTS.md").read_text()
        self.assertIn("./context", told)
        self.assertIn("Never write", told)
        self.assertNotIn("efex.py", told)  # nothing here is a command of the workspace's agent

    def test_an_app_works_inside_the_root_and_one_that_does_not_is_named(self):
        with tempfile.TemporaryDirectory() as elsewhere:
            code, _, err = self.run_cli("add", str(self.skill), elsewhere)
            self.assertEqual((code, "inside the workspace" in err), (2, True))
            self.assertIn("inside the workspace", self.run_cli("add", str(self.skill), ".")[2])
            stored = json.loads((self.root / "efex.json").read_text())
            stored["apps"] = [{"name": "notes", "skill": str(self.skill), "workdir": elsewhere}]
            (self.root / "efex.json").write_text(json.dumps(stored))
            code, out, _ = self.run_cli("check")
            self.assertEqual((code, "  The app 'notes' works outside the workspace" in out), (1, True))

    def test_a_root_of_an_older_efex_gives_the_agents_own_part_to_its_folder(self):
        path = self.root / "AGENTS.md"
        path.write_text(path.read_text() + "\n<!-- efex:apps: written by 'efex add' and 'efex remove', do not edit -->\nold table\n<!-- /efex:apps -->\n\n"
                        "<!-- efex:work: written by efex, do not edit -->\nold rules\n<!-- /efex:work -->\n\nWe sell bread.\n")
        (self.root / "CLAUDE.md").unlink()
        (self.root / "CLAUDE.md").write_text("@AGENTS.md\n")
        self.run_cli("link")
        text = path.read_text()
        self.assertEqual(("old table" in text, "old rules" in text, "efex:work" in text, "We sell bread." in text), (False, False, False, True))
        self.assertTrue((self.root / "CLAUDE.md").is_symlink())

    def test_the_rules_of_working_here_follow_efex_and_leave_the_users_text(self):
        path = self.root / "_agent" / "AGENTS.md"
        path.write_text(path.read_text().replace("## Working here", "## Working here, as an older efex wrote it") + "\nWe sell bread.\n")
        self.run_cli("link")
        text = path.read_text()
        self.assertEqual((text.count("## Working here\n"), "as an older efex" in text, "We sell bread." in text), (1, False, True))
        named = re.findall(rf"{re.escape(str(HOME))}/references/([a-z-]+\.md)", text)  # the topics it is sent to: each is there
        self.assertEqual(sorted(set(named)), ["automations.md", "calls.md", "context.md", "dashboard.md", "delegating.md", "onboarding.md", "review.md", "zettelkasten.md"])
        self.assertEqual([name for name in named if not (HOME / "references" / name).is_file()], [])

    def test_the_copies_of_the_reviewer_an_older_efex_put_into_the_root_are_taken_out(self):
        for folder in (self.root, self.root / "_agent"):
            (folder / ".claude/agents").mkdir(parents=True, exist_ok=True)
            (folder / ".claude/agents/knowledge-reviewer.md").write_text("where an older efex put it")
        self.run_cli("link")
        for folder in (self.root, self.root / "_agent"):
            self.assertFalse((folder / ".claude/agents/knowledge-reviewer.md").exists())

    def test_efex_is_a_program_and_no_skill(self):
        self.assertEqual(((HOME / "HOME.md").exists(), (HOME / "README.md").is_file()), (False, True))
        self.assertNotIn("HOME.md", self.run_cli("context")[1] + (self.root / "AGENTS.md").read_text())

    def test_context_names_notes_and_files(self):
        self.run_cli("note-add", "--title", "A", "--text", "known")
        self.assertIn(f"Context: {self.root / 'context'}, linked as 'context' in the folder of every app: 1 notes in 'notes/', 0 files in 'files/'.",
                      self.run_cli("context")[1])

    def older(self):
        """The root as an older efex left it: the notes in wissensbasis/, linked under that name."""
        self.run_cli("add", str(self.skill), "a")
        self.run_cli("note-add", "--title", "A", "--text", "known")
        context, old = self.root / "context", self.root / "wissensbasis"
        (self.root / "a" / "context").unlink()
        self.base.rename(old)
        context.joinpath("files").rmdir()
        context.rmdir()
        (self.root / "a" / "wissensbasis").symlink_to("../wissensbasis", target_is_directory=True)
        path = self.root / "AGENTS.md"
        path.write_text(path.read_text().replace("## Context", "## Knowledge base"))
        return old

    def test_the_first_command_moves_the_notes_of_an_older_root_with_their_past(self):
        old = self.older()
        code, out, _ = self.run_cli("view", "notes")
        self.assertEqual((code, [note["title"] for note in json.loads(out)["notes"]]), (0, ["A"]))  # only JSON on the output
        self.assertEqual(((self.base / "A.md").read_text(), old.exists(), (self.root / "a" / "wissensbasis").is_symlink()), ("known\n", False, False))
        self.assertEqual((self.root / "a" / "context" / "notes" / "A.md").read_text(), "known\n")
        self.assertIn("## Context", (self.root / "AGENTS.md").read_text())
        self.assertEqual(self.run_cli("check")[0], 0)
        if (self.base / ".git").is_dir():
            self.assertIn("1 version(s)", self.run_cli("note-history", "A")[1])

    def test_notes_written_in_between_are_never_mixed_with_the_old_ones(self):
        old = self.older()
        self.base.mkdir(parents=True)
        (self.base / "B.md").write_text("new\n")
        code, out, _ = self.run_cli("check")
        self.assertEqual((code, "as an older efex kept them, and in" in out, (old / "A.md").is_file()), (1, True, True))

if __name__ == "__main__":
    unittest.main()
