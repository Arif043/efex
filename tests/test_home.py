"""The home screen: one arrangement per person and kind of device, kept in the root."""
import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "scripts"))
sys.path.insert(0, str(HOME / "lib"))

import aios  # noqa: E402


class TestHome(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve() / "root"
        self.cli("init")

    def cli(self, *args, stdin="", user="", code=0):
        out, err = io.StringIO(), io.StringIO()
        old = sys.stdin
        sys.stdin = io.StringIO(stdin)
        os.environ["HOST_USER"] = user
        try:
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                self.assertEqual(aios.main(["--root", str(self.root), *args]), code, err.getvalue())
        finally:
            sys.stdin = old
            os.environ.pop("HOST_USER", None)
        return out.getvalue() or err.getvalue()

    def test_each_person_and_kind_keeps_its_own(self):
        self.assertEqual(json.loads(self.cli("home", "desktop", user="anna")), {})
        desktop = {"layout": ["a", {"id": "w-1", "widget": "_:inbox", "size": "medium"}], "spots": {"a": {"page": 0, "column": 3, "row": 1}}}
        self.cli("home", "desktop", "--set", stdin=json.dumps(desktop), user="anna")
        self.cli("home", "mobile", "--set", stdin=json.dumps({"layout": ["a"]}), user="anna")
        said = json.loads(self.cli("home", "desktop", user="anna"))
        self.assertEqual((said["layout"], said["spots"]), (desktop["layout"], desktop["spots"]))
        self.assertEqual(json.loads(self.cli("home", "mobile", user="anna"))["spots"], {})
        self.assertEqual(json.loads(self.cli("home", "tablet", user="anna")), {})
        self.assertEqual(json.loads(self.cli("home", "desktop", user="ben")), {})

    def test_anything_else_is_refused(self):
        for bad in ("[]", "no", json.dumps({"layout": {}}), json.dumps({"layout": [], "spots": []})):
            with self.subTest(bad):
                self.assertIn("arrangement", self.cli("home", "desktop", "--set", stdin=bad, code=2))


if __name__ == "__main__":
    unittest.main()
