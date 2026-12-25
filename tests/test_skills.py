"""The skills of a root lie in the root: a copy of a folder, a ZIP or a Git repository comes into _skills/, a new
version replaces it, and an older root whose skills lay elsewhere is taken in once."""
import json
import shutil
import subprocess
import sys
import unittest
import zipfile
from unittest import mock

from test_efex import CONTRACT, HOME, EfexBase

import web  # noqa: E402
from root import Root  # noqa: E402


class TestSkills(EfexBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.copy = self.root / "_skills" / "notes"

    def zipped(self, name="notes.zip", inner="notes-1.0/", more=()):
        archive = self.skill.parent / name
        with zipfile.ZipFile(archive, "w") as held:
            for file in self.skill.iterdir():
                held.write(file, inner + file.name)
            for entry, text in more:
                held.writestr(entry, text)
        return archive

    def held(self):
        """What lies in _skills, beside the lock."""
        return sorted(path.name for path in (self.root / "_skills").iterdir() if path.name != ".lock") if (self.root / "_skills").exists() else []

    def apps(self):
        return json.loads((self.root / "efex.json").read_text())["apps"]

    def test_a_zip_with_its_skill_in_one_folder_becomes_an_app(self):
        code, out, err = self.run_cli("add", str(self.zipped()))
        self.assertEqual((code, err), (0, ""))
        self.assertEqual(self.apps(), [{"name": "notes", "skill": "_skills/notes", "workdir": "notes"}])
        self.assertEqual(((self.copy / "notes.py").is_file(), (self.root / "notes").is_dir()), (True, True))
        self.assertEqual(self.run_cli("check", "notes")[:2], (0, "notes: ok\n"))

    def test_a_zip_that_reaches_out_of_its_folder_or_is_no_app_is_refused(self):
        code, _, err = self.run_cli("add", str(self.zipped(more=[("../../evil.py", "x")])))
        self.assertEqual((code, "out of its folder" in err), (2, True))
        (self.skill / "app.json").unlink()
        self.assertIn("it is no app", self.run_cli("add", str(self.zipped("bare.zip")))[2])
        (self.skill.parent / "not.zip").write_text("plain text")
        self.assertIn("no ZIP file", self.run_cli("add", str(self.skill.parent / "not.zip"))[2])
        self.assertEqual((self.apps(), self.held()), ([], []))

    def test_a_link_out_of_the_skill_is_refused(self):
        (self.skill / "elsewhere").symlink_to(self.root.parent)
        self.assertIn("links out of the skill", self.run_cli("add", str(self.skill))[2])

    def test_look_tells_what_the_skill_brings_and_adds_nothing(self):
        (self.skill / "app.json").write_text(json.dumps({**CONTRACT, "commands": ["write"], "webhooks": {"in/{id}": ["take", "{id}"]},
                                                         "connect": ["wss://voice.example.com"], "workers": {"listen": ["listen", "--quiet"]}}))
        seen = json.loads(self.run_cli("add", str(self.zipped()), "--look")[1])
        self.assertEqual((seen["name"], seen["commands"], seen["webhooks"], seen["connect"], seen["workers"], seen["here"]),
                         ("notes", ["write"], ["in/{id}"], ["wss://voice.example.com"], ["listen --quiet"], False))
        self.assertEqual((self.apps(), self.copy.exists()), ([], False))
        self.run_cli("add", str(self.skill))
        self.assertEqual(json.loads(self.run_cli("add", str(self.skill), "--look")[1])["apps"], ["notes"])

    def test_update_replaces_the_skill_and_leaves_the_data_of_its_apps(self):
        self.run_cli("add", str(self.skill), "a")
        (self.root / "a" / "store.txt").write_text("kept")
        (self.skill / "app.json").write_text(json.dumps({**CONTRACT, "title": "Notes 2"}))
        (self.skill / "new.txt").write_text("new")
        self.assertIn("with 'clone'", self.run_cli("add", str(self.skill), "b")[2])
        code, out, _ = self.run_cli("update", str(self.zipped()))
        self.assertEqual((code, "its apps notes keep" in out), (0, True))
        self.assertEqual(((self.copy / "new.txt").read_text(), (self.root / "a" / "store.txt").read_text()), ("new", "kept"))
        self.assertEqual(json.loads(self.run_cli("view", "apps")[1])["apps"][0]["title"], "Notes 2")
        self.assertEqual(self.held(), ["notes"])  # nothing left over
        other = self.skill.parent / "other"
        other.mkdir()
        (other / "app.json").write_text(json.dumps({**CONTRACT, "name": "other"}))
        self.assertIn("Take it in with 'add'", self.run_cli("update", str(other))[2])

    def test_the_skill_goes_with_its_last_app_and_the_data_stays(self):
        self.run_cli("add", str(self.skill), "a")
        self.run_cli("clone", "notes", "--title", "Zwei", "--purpose", "Das andere.", "--original-purpose", "Das eine.")
        self.run_cli("remove", "notes")
        self.assertTrue(self.copy.is_dir())  # the clone still uses it
        self.assertIn("is gone with it", self.run_cli("remove", "zwei")[1])
        self.assertEqual((self.copy.exists(), (self.root / "a").is_dir()), (False, True))

    @unittest.skipUnless(shutil.which("git"), "Git is not on this computer")
    def test_a_repository_that_gives_nothing_is_explained(self):
        import skills
        said = {"fatal: could not read Username for 'https://github.com': terminal prompts disabled": skills.CLOSED,
                "remote: Repository not found.\nfatal: repository 'https://github.com/a/b.git/' not found": skills.CLOSED,
                "fatal: unable to access 'https://x/': Could not resolve host: x": skills.OFFLINE,
                "fatal: early EOF": "https://x/b.git could not be cloned: fatal: early EOF"}
        for words, told in said.items():
            done = subprocess.CompletedProcess([], 128, "", words)
            with self.subTest(words), mock.patch("skills.subprocess.run", return_value=done), self.assertRaises(skills.RootError) as refused:
                skills._cloned("https://x/b.git", self.root)
            self.assertEqual(str(refused.exception), told)
        for language in ("de", "tr"):  # the page says it in the language of the reader
            known = (HOME / "web" / "static" / "js" / "locales" / f"{language}.js").read_text(encoding="utf-8")
            self.assertTrue(skills.CLOSED in known and skills.OFFLINE in known)

    def test_a_git_repository_is_cloned_without_its_history(self):
        def git(*args):
            subprocess.run(["git", "-C", str(self.skill), *args], check=True, capture_output=True)
        git("init", "-q")
        git("add", ".")
        git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "first")
        code, _, err = self.run_cli("add", f"file://{self.skill}", "a")
        self.assertEqual((code, err), (0, ""))
        self.assertEqual(((self.copy / "notes.py").is_file(), (self.copy / ".git").exists()), (True, False))

    def test_an_older_root_takes_its_skills_in_once_and_apps_of_one_skill_share_a_copy(self):
        stored = json.loads((self.root / "efex.json").read_text())
        stored["apps"] = [{"name": "notes", "skill": str(self.skill), "workdir": "a"},
                          {"name": "privat", "skill": str(self.skill), "workdir": "b", "title": "Privat", "purpose": "x"}]
        (self.root / "efex.json").write_text(json.dumps(stored))
        code, _, err = self.run_cli("automations")
        self.assertIn("Skills copied into", err)
        self.assertEqual([app["skill"] for app in self.apps()], ["_skills/notes", "_skills/notes"])
        self.assertEqual(self.run_cli("automations")[2], "")  # once
        self.assertEqual(self.held(), ["notes"])
        stored = json.loads((self.root / "efex.json").read_text())
        stored["apps"].append({"name": "outside", "skill": str(self.skill), "workdir": "c"})
        (self.root / "efex.json").write_text(json.dumps(stored))
        named = web._named(Root(self.root), {})
        self.assertEqual((list(named), named["apps/notes"][0]), (["apps/notes", "apps/privat"], self.copy))  # nothing outside is served

    def test_commands_that_run_at_once_take_an_older_root_in_once(self):
        """A host runs many commands at the same moment: each finds the skills still outside, only one copies them."""
        stored = json.loads((self.root / "efex.json").read_text())
        stored["apps"] = [{"name": "notes", "skill": str(self.skill), "workdir": "a"}]
        (self.root / "efex.json").write_text(json.dumps(stored))
        script = [sys.executable, str(HOME / "scripts" / "efex.py"), "--root", str(self.root), "view", "apps"]
        running = [subprocess.Popen(script, stdout=subprocess.PIPE, stderr=subprocess.PIPE) for _ in range(6)]
        codes = [process.wait(timeout=60) for process in running]
        for process in running:
            process.stdout.close()
            process.stderr.close()
        self.assertEqual((codes, self.held(), [app["skill"] for app in self.apps()]), ([0] * 6, ["notes"], ["_skills/notes"]))


if __name__ == "__main__":
    unittest.main()
