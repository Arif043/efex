"""The host: the apps of a running host follow what its starter names."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of aios: host
import tempfile
import unittest

from host import HostError
from host.mounting import Mounting


class TestMounting(unittest.TestCase):
    def setUp(self):
        self.named, self.mounts, self.seen = {"": ("root", "r")}, {}, []
        self.mounting = Mounting(lambda: self.named, self.make, lambda prefix, mount: self.seen.append(("joined", prefix)),
                                 lambda prefix, mount: self.seen.append(("left", prefix)))

    def make(self, prefix, entry):
        if entry[0] == "broken":
            raise HostError("no contract")
        return f"{entry[0]} in {entry[1]}"

    def test_an_app_that_is_named_later_is_mounted_without_a_new_start(self):
        self.mounting.settle(self.mounts, strict=True)
        self.named = {**self.named, "/apps/crm/": ("crm", "a")}
        self.mounting.settle(self.mounts)
        self.assertEqual(self.mounts, {"": "root in r", "apps/crm": "crm in a"})
        self.assertEqual(self.seen, [("joined", ""), ("joined", "apps/crm")])

    def test_an_app_that_is_named_no_more_leaves_and_the_others_stay_as_they_are(self):
        self.named = {**self.named, "apps/crm": ("crm", "a")}
        self.mounting.settle(self.mounts, strict=True)
        root = self.mounts[""]
        self.named = {"": ("root", "r")}
        self.mounting.settle(self.mounts)
        self.assertEqual((list(self.mounts), self.mounts[""] is root, self.seen[-1]), ([""], True, ("left", "apps/crm")))

    def test_an_app_that_works_elsewhere_now_is_mounted_anew(self):
        self.named = {"apps/crm": ("crm", "a")}
        self.mounting.settle(self.mounts, strict=True)
        self.named = {"apps/crm": ("crm", "b")}
        self.mounting.settle(self.mounts)
        self.assertEqual((self.mounts, self.seen), ({"apps/crm": "crm in b"}, [("joined", "apps/crm"), ("left", "apps/crm"), ("joined", "apps/crm")]))

    def test_an_app_that_cannot_be_mounted_stops_a_start_but_not_a_running_host(self):
        self.named = {"apps/x": ("broken", "a"), "apps/crm": ("crm", "a")}
        self.assertRaises(HostError, self.mounting.settle, {}, True)
        self.mounting.settle(self.mounts)
        self.assertEqual(self.mounts, {"apps/crm": "crm in a"})
        self.named = {"apps/x": ("mended", "a"), "apps/crm": ("crm", "a")}
        self.mounting.settle(self.mounts)
        self.assertEqual(self.mounts["apps/x"], "mended in a")

    def test_an_app_whose_skill_is_a_new_version_is_mounted_anew(self):
        with tempfile.TemporaryDirectory() as folder:
            (_Path(folder) / "app.json").write_text("{}")
            self.named = {"apps/crm": (folder, "a")}
            self.mounting.settle(self.mounts, strict=True)
            self.mounting.settle(self.mounts)
            self.assertEqual(self.seen, [("joined", "apps/crm")])
            (_Path(folder) / "new.json").write_text("{}")
            (_Path(folder) / "new.json").replace(_Path(folder) / "app.json")
            self.mounting.settle(self.mounts)
            self.assertEqual(self.seen, [("joined", "apps/crm"), ("left", "apps/crm"), ("joined", "apps/crm")])


if __name__ == "__main__":
    unittest.main()
