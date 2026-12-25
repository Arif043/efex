"""What is installed is written down to the exact version: requirements.txt is made from requirements.in."""
import re
import unittest

from test_efex import HOME


class TestRequirements(unittest.TestCase):
    def test_everything_efex_asks_for_is_pinned(self):
        asked = set(re.findall(r"^([a-z0-9-]+)", (HOME / "requirements.in").read_text(), re.M))
        lines = [line for line in (HOME / "requirements.txt").read_text().splitlines() if line and not line.lstrip().startswith("#")]
        pinned = {line.split("==")[0] for line in lines if re.match(r"[a-z0-9-]+==\d", line)}
        self.assertEqual([line for line in lines if "==" not in line], [])
        self.assertTrue(asked and asked <= pinned, asked - pinned)
