"""What every app of a root shares: the knowledge base, linked into each app's folder, and what an app's
agent is told about it."""
import tempfile
import unittest
from pathlib import Path

from test_aios import HOME, AiosBase

import shared  # noqa: E402
from root import Root  # noqa: E402


class TestShared(AiosBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.base = self.root / "wissensbasis"

    def test_a_root_has_a_knowledge_base_and_agents_md_says_where(self):
        self.assertTrue(self.base.is_dir())
        text = (self.root / "AGENTS.md").read_text()
        self.assertIn("## Knowledge base", text)
        self.assertIn("lies in `wissensbasis/`", text)

    def test_an_app_gets_a_link_that_survives_moving_the_root(self):
        self.assertEqual(self.run_cli("add", str(self.skill), "my-notes")[0], 0)
        self.run_cli("note-add", "--title", "A", "--text", "known")
        link = self.root / "my-notes" / "wissensbasis"
        self.assertEqual((link.is_symlink(), (link / "A.md").read_text()), (True, "known\n"))
        moved = self.root.parent / "moved"
        self.root.rename(moved)
        self.assertEqual((moved / "my-notes" / "wissensbasis" / "A.md").read_text(), "known\n")

    def test_an_app_outside_the_root_is_linked_too(self):
        with tempfile.TemporaryDirectory() as outside:
            self.run_cli("add", str(self.skill), outside)
            self.assertEqual((Path(outside) / "wissensbasis").resolve(), self.base.resolve())

    def test_removing_an_app_takes_only_the_link_away(self):
        self.run_cli("add", str(self.skill), "a")
        self.run_cli("note-add", "--title", "A", "--text", "known")
        self.run_cli("remove", "notes")
        self.assertEqual(((self.root / "a").is_dir(), (self.root / "a" / "wissensbasis").exists(), (self.base / "A.md").is_file()), (True, False, True))

    def test_what_lies_in_the_place_of_the_link_is_left_and_named(self):
        (self.root / "a" / "wissensbasis").mkdir(parents=True)
        code, out, _ = self.run_cli("add", str(self.skill), "a")
        self.assertEqual(code, 0)
        self.assertIn("is there already and is not the link", out)
        code, out, _ = self.run_cli("check")
        self.assertEqual(code, 1)
        self.assertIn("  The app 'notes' has no link to the knowledge base", out)

    def test_link_mends_a_root_made_before_it_had_a_knowledge_base(self):
        self.run_cli("add", str(self.skill), "a")
        (self.root / "a" / "wissensbasis").unlink()
        self.base.rmdir()
        path = self.root / "AGENTS.md"
        path.write_text(path.read_text().split("<!-- aios:knowledge")[0] + "## The business\n\nWe sell bread.\n")
        self.assertIn("is missing: run 'link'", self.run_cli("check")[1])
        self.assertEqual(self.run_cli("link")[0], 0)
        self.assertEqual((self.root / "a" / "wissensbasis").resolve(), self.base.resolve())
        text = path.read_text()
        self.assertEqual((text.count("## Knowledge base"), "We sell bread." in text), (1, True))
        self.assertEqual(self.run_cli("check")[0], 0)

    def test_an_app_cannot_work_inside_the_knowledge_base(self):
        self.assertIn("is the knowledge base", self.run_cli("add", str(self.skill), "wissensbasis/inner")[2])
        self.assertFalse((self.base / "inner").exists())

    def test_the_agent_of_an_app_is_told_where_the_knowledge_base_is_only_if_it_reaches_it(self):
        self.run_cli("add", str(self.skill), "a")
        root = Root(self.root)
        told = shared.briefing(root, root.mount("notes"))
        self.assertIn("./wissensbasis", told)
        self.assertIn(str(self.base), told)
        self.assertIn("Never write", told)
        (self.root / "a" / "wissensbasis").unlink()
        self.assertEqual(shared.briefing(root, root.mount("notes")), "")

    def test_the_rules_of_working_here_follow_aios_and_leave_the_users_text(self):
        path = self.root / "AGENTS.md"
        path.write_text(path.read_text().replace("## Working here", "## Working here, as an older aios wrote it") + "\nWe sell bread.\n")
        self.run_cli("link")
        text = path.read_text()
        self.assertEqual((text.count("## Working here\n"), "as an older aios" in text, "We sell bread." in text), (1, False, True))
        self.assertIn(str(HOME / "references" / "workspace.md"), text)
        self.assertTrue((HOME / "references" / "workspace.md").is_file())

    def test_a_coding_agent_opened_in_the_root_finds_the_reviewer(self):
        claude, codex = self.root / ".claude/agents/knowledge-reviewer.md", self.root / ".codex/agents/knowledge_reviewer.toml"
        self.assertEqual(claude.read_text(), (HOME / "agents" / claude.name).read_text())
        self.assertEqual(codex.read_text(), (HOME / "agents" / codex.name).read_text())

    def test_aios_is_a_program_and_no_skill(self):
        self.assertEqual(((HOME / "HOME.md").exists(), (HOME / "README.md").is_file()), (False, True))
        self.assertNotIn("HOME.md", self.run_cli("context")[1] + (self.root / "AGENTS.md").read_text())

    def test_context_names_the_knowledge_base(self):
        self.run_cli("note-add", "--title", "A", "--text", "known")
        self.assertIn(f"Knowledge base: {self.base} (1 notes)", self.run_cli("context")[1])


if __name__ == "__main__":
    unittest.main()
