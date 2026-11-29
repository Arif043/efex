"""The workspace as a web app a browser can install: its manifest names what is really there."""
import json
import struct
import unittest
from pathlib import Path

PAGES = Path(__file__).resolve().parent.parent / "web" / "static"


def size_of(picture: Path) -> str:
    """Width and height as a PNG states them itself."""
    width, height = struct.unpack(">II", picture.read_bytes()[16:24])
    return f"{width}x{height}"


class TestWebApp(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads((PAGES / "app.webmanifest").read_text(encoding="utf-8"))
        self.page = (PAGES / "index.html").read_text(encoding="utf-8")

    def test_the_page_names_its_manifest_and_its_icon_for_a_phone(self):
        self.assertIn('<link rel="manifest" href="app.webmanifest">', self.page)
        self.assertTrue((PAGES / "img" / "app-180.png").is_file())
        self.assertIn('href="img/app-180.png"', self.page)

    def test_it_opens_in_a_window_of_its_own_at_the_workspace(self):
        self.assertEqual((self.manifest["display"], self.manifest["start_url"], self.manifest["scope"]), ("standalone", "./", "./"))

    def test_every_icon_is_there_in_the_size_it_states(self):
        for icon in self.manifest["icons"]:
            self.assertEqual(size_of(PAGES / icon["src"]), icon["sizes"])
        sizes = {icon["sizes"] for icon in self.manifest["icons"]}
        self.assertLessEqual({"192x192", "512x512"}, sizes)  # what a browser asks for before it offers to install
        self.assertIn("maskable", {icon["purpose"] for icon in self.manifest["icons"]})


if __name__ == "__main__":
    unittest.main()
