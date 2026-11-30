"""The contract of the workspace names what its command line really has for the knowledge base, and the
reviewer of notes is there in both forms."""
import unittest

from test_aios import SKILL
from test_notes import NotesBase

import aios  # noqa: E402
from hostkit import load  # noqa: E402


class TestContract(NotesBase):
    def test_every_command_and_route_of_the_contract_exists(self):
        app, known = load(SKILL), set(aios.GUIDE)
        self.assertLessEqual(app.commands, known)
        self.assertLessEqual({route.args[0] for route in app.routes} | {app.check[0]}, known)
        self.assertLessEqual({route.args[1] for route in app.routes}, set(aios.commands.VIEWS))

    def test_the_review_package_names_every_note_with_the_root_in_the_command(self):
        self.note("A", "[[B]]")
        self.note("B", "[[A]]")
        code, out, _ = self.run_cli("note-review", "A", "b")
        self.assertEqual((code, out.count("  Note:")), (0, 2))
        self.assertIn(f"--root {self.root} note-show B", out)
        self.assertTrue(all((SKILL / part).exists() for part in ("references/zettelkasten.md", "references/review.md", "examples")))
        self.assertEqual(self.run_cli("note-review", "Nothing")[0], 2)

    def test_the_form_for_codex_is_what_the_markdown_says(self):
        from hostkit.subagents import codex_form, codex_name, subagents
        app = load(SKILL)
        found = subagents(app.folder, app.subagents)
        self.assertEqual(list(found), ["knowledge-reviewer"])
        for name, definition in found.items():
            written = (app.folder / app.subagents / f"{codex_name(name)}.toml").read_text(encoding="utf-8")
            self.assertEqual(written, codex_form(name, definition), f"write it again: python3 -m hostkit.codex_forms {app.subagents}")


if __name__ == "__main__":
    unittest.main()
