"""Whether a newer efex is out: what GitHub names as the newest release is compared with this efex, and nothing is
asked of it before somebody wants to know."""
import io
import json
import unittest
import urllib.error
from unittest import mock

from test_efex import HOME, EfexBase

import releases  # noqa: E402
import version  # noqa: E402
from host import load  # noqa: E402
from host.routes import find  # noqa: E402
from root import RootError  # noqa: E402


def refused(code):
    return urllib.error.HTTPError(releases.NEWEST, code, "no", {}, io.BytesIO(b"{}"))


class TestReleases(EfexBase):
    def answering(self, **given):
        patched = mock.patch("urllib.request.urlopen", **given)
        self.addCleanup(patched.stop)
        return patched.start()

    def test_a_higher_number_is_newer_and_not_by_its_letters(self):
        with mock.patch.object(version, "VERSION", "0.9.0"):
            self.assertEqual(releases.found(lambda: "v0.10.0"), {"latest": "0.10.0", "newer": True, "page": f"{releases.PAGE}/tag/v0.10.0"})
            self.assertFalse(releases.found(lambda: "v0.9.0")["newer"])
            self.assertFalse(releases.found(lambda: "v0.8.9")["newer"])  # a clone ahead of the release

    def test_a_name_that_is_no_version_is_refused(self):
        with self.assertRaises(RootError):
            releases.found(lambda: "v1/../../elsewhere")

    def test_before_the_first_release_there_is_nothing_newer(self):
        self.answering(side_effect=refused(404))
        self.assertEqual(releases.found(), {"latest": "", "newer": False, "page": releases.PAGE})

    def test_what_keeps_github_from_answering_is_said(self):
        for error, words in ((refused(403), "HTTP 403"), (urllib.error.URLError("offline"), "could not be reached"), (TimeoutError(), "could not be reached")):
            with self.subTest(words):
                self.answering(side_effect=error)
                with self.assertRaisesRegex(RootError, words):
                    releases.found()

    def test_the_settings_show_the_version_without_asking_and_the_command_asks(self):
        self.run_cli("init")
        asked = self.answering()
        self.assertEqual(json.loads(self.run_cli("view", "about")[1])["version"], version.named())
        asked.assert_not_called()
        asked.return_value.__enter__.return_value.read.return_value = b'{"tag_name": "v99.0.0"}'
        self.assertTrue(json.loads(self.run_cli("view", "updates")[1])["newer"])
        self.assertIn("efex 99.0.0 is out", self.run_cli("updates")[1])

    def test_the_pages_reach_both(self):
        app = load(HOME)
        for path in ("about", "updates"):
            self.assertIsNotNone(find(app, "get", path), path)


if __name__ == "__main__":
    unittest.main()
