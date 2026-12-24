"""The contract of the workspace names what its command line really has for the notes of the context, and the
reviewer of notes is there in both forms."""
import unittest

from test_efex import HOME
from test_notes import NotesBase

import efex  # noqa: E402
from host import load  # noqa: E402


class TestContract(NotesBase):
    def test_every_command_and_route_of_the_contract_exists(self):
        app, known = load(HOME), set(efex.GUIDE)
        self.assertLessEqual(app.commands, known)
        self.assertLessEqual({route.args[0] for route in app.routes}, known)
        # Earlier behaviour before the context gate
        # the workspace's agent is handed no open points after its answer: an app's are that app's
        self.assertEqual(app.check, ("note-audit", "--gate"))
        self.assertTrue(app.check_fresh)
        self.assertLessEqual({route.args[1] for route in app.routes if route.args[0] == "view"}, set(efex.commands.VIEWS))
        skills = [route for route in app.routes if route.args[0] in ("add", "update")]
        self.assertEqual((len(skills), all(route.admin and route.method == "post" for route in skills)), (6, True))  # only an administrator takes apps in

    def test_the_review_package_names_every_note_with_the_root_in_the_command(self):
        self.note("A", "[[B]]")
        self.note("B", "[[A]]")
        code, out, _ = self.run_cli("note-review", "A", "b")
        self.assertEqual((code, out.count("  Note:")), (0, 2))
        self.assertIn(f"--root {self.root} note-show B", out)
        self.assertTrue(all((HOME / part).exists() for part in ("references/zettelkasten.md", "references/review.md", "examples")))
        self.assertEqual(self.run_cli("note-review", "Nothing")[0], 2)

    def test_the_forms_beside_the_subagents_are_what_their_definitions_say(self):
        from host.subagents import stale, subagents
        app = load(HOME)
        self.assertEqual(list(subagents(app.folder, app.subagents)), ["knowledge-analyst", "knowledge-librarian", "knowledge-reviewer"])
        for name in subagents(app.folder, app.subagents):
            role = app.folder / app.subagents / (name.replace("-", "_") + ".toml")
            self.assertIn('sandbox_mode = "read-only"', role.read_text())
        self.assertEqual(stale(app.folder / app.subagents), [], f"write them again: python3 -m host.forms {app.subagents}")


if __name__ == "__main__":
    unittest.main()
