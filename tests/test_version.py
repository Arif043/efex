"""The version of efex: what --version says, and that every place that names the release names the same one."""
import contextlib
import io
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

from test_efex import HOME, efex

import version  # noqa: E402
from version import VERSION  # noqa: E402


class TestVersion(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.home = Path(folder.name)

    def git(self, *args):
        subprocess.run(["git", "-C", str(self.home), "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false",
                        "-c", "tag.gpgsign=false", *args], check=True, capture_output=True)

    def test_the_command_line_says_the_version(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), self.assertRaises(SystemExit) as ended:
            efex.main(["--version"])
        self.assertEqual(ended.exception.code, 0)
        self.assertTrue(out.getvalue().startswith(f"efex {VERSION}"), out.getvalue())

    def test_a_copy_without_git_says_the_number_alone(self):
        self.assertEqual(version.named(self.home), VERSION)

    def test_a_clone_says_when_it_is_not_the_release(self):
        self.git("init", "-q")
        (self.home / "a").write_text("1")
        self.git("add", ".")
        self.git("commit", "-qm", "one")
        self.assertRegex(version.named(self.home), rf"^{re.escape(VERSION)} \([0-9a-f]+\)$")
        self.git("tag", "-a", f"v{VERSION}", "-m", "release")
        self.assertEqual(version.named(self.home), VERSION)
        (self.home / "a").write_text("2")
        self.assertRegex(version.named(self.home), rf"^{re.escape(VERSION)} \([0-9a-f]+, changed\)$")

    def test_a_computer_without_git_says_the_number_alone(self):
        def missing(*args, **options):
            raise FileNotFoundError("git")
        (self.home / ".git").mkdir()
        self.assertEqual(version.named(self.home, missing), VERSION)

    def test_every_way_in_installs_this_version(self):
        for name in ("README.md", "site/index.html", "site/docs/index.html"):
            with self.subTest(name):
                self.assertEqual(set(re.findall(r"--branch v(\S+)", (HOME / name).read_text())), {VERSION})

    def test_the_changelog_begins_with_this_version(self):
        entries = re.findall(r"^## (\S+)$", (HOME / "CHANGELOG.md").read_text(), re.M)
        self.assertEqual([entry for entry in entries if entry != "Unreleased"][0], VERSION)


if __name__ == "__main__":
    unittest.main()
