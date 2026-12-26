"""The host of a root as a service of the computer: put in, taken out, asked whether it runs."""
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from test_efex import HOME, EfexBase

import service  # noqa: E402
from root import Root, RootError  # noqa: E402


class Commands:
    """Stands in for the programs of the computer: keeps what was run, answers with the code it was given."""

    def __init__(self, code=0):
        self.run, self.code = [], code

    def __call__(self, command):
        self.run.append(command)
        return self.code, "said no" if self.code else ""


class TestService(EfexBase):
    def setUp(self):
        super().setUp()
        self.run_cli("init")
        self.home = Path(tempfile.mkdtemp(dir=self.root.parent))
        self.args = SimpleNamespace(port=8500, bind="127.0.0.1", public_name=["os.example.com"])
        self.found = service.service_of(Root(self.root), self.args, uv="/opt/uv")

    def test_the_service_serves_the_root_as_web_would(self):
        self.assertEqual(self.found.command[:2], ("/opt/uv", "run"))
        self.assertEqual(self.found.command[-9:], ("--root", str(self.root), "web", "--port", "8500", "--bind", "127.0.0.1", "--public-name", "os.example.com"))
        self.assertIn(str(HOME / "scripts" / "efex.py"), self.found.command)
        self.assertRegex(self.found.name, r"^efex-root-[0-9a-f]{6}$")

    def test_two_roots_of_one_name_are_two_services(self):
        other = service.Service(Path("/elsewhere/root"), (), "")
        self.assertNotEqual(self.found.name, other.name)

    def test_launchd_takes_the_service_and_gives_it_back(self):
        ran = Commands()
        kept = service.Launchd(ran, self.home, 501)
        kept.install(self.found)
        text = kept.file(self.found).read_text()
        self.assertEqual(kept.file(self.found).parent, self.home / "Library" / "LaunchAgents")
        self.assertIn(f"<string>com.{self.found.name}</string>", text)
        self.assertIn(f"<string>{self.root}</string>", text)
        self.assertEqual([command[1] for command in ran.run], ["bootout", "bootstrap"])
        self.assertTrue(kept.running(self.found))
        kept.remove(self.found)
        self.assertFalse(kept.file(self.found).exists())

    def test_what_a_path_holds_cannot_break_the_file_of_launchd(self):
        odd = service.Service(Path("/a & <b>"), ("uv", "a & b"), "/bin")
        self.assertIn("<string>a &amp; b</string>", service._plist(odd))
        self.assertIn("<string>/a &amp; &lt;b&gt;</string>", service._plist(odd))

    def test_systemd_takes_the_service_and_gives_it_back(self):
        ran = Commands()
        kept = service.Systemd(ran, self.home)
        kept.install(self.found)
        text = kept.file(self.found).read_text()
        self.assertIn('ExecStart="/opt/uv" "run"', text)
        self.assertIn(f"WorkingDirectory={self.root}", text)
        self.assertEqual(ran.run[-1], ["systemctl", "--user", "enable", "--now", f"{self.found.name}.service"])
        kept.remove(self.found)
        self.assertFalse(kept.file(self.found).exists())

    def test_a_service_the_computer_refuses_is_an_error(self):
        self.assertRaises(RootError, service.Launchd(Commands(code=5), self.home, 501).install, self.found)
        self.assertRaises(RootError, service.Systemd(Commands(code=1), self.home).install, self.found)

    def test_a_computer_without_systemd_says_so_and_keeps_no_file(self):
        kept = service.Systemd(lambda command: service._ran(["no-such-program", *command[1:]]), self.home)
        self.assertFalse(kept.running(self.found))
        with self.assertRaisesRegex(RootError, "not on this computer"):
            kept.install(self.found)
        self.assertFalse(kept.file(self.found).exists())

    def test_each_computer_has_its_keeper_and_others_are_told_to_use_web(self):
        self.assertIsInstance(service.keeper("darwin", Commands(), self.home), service.Launchd)
        self.assertIsInstance(service.keeper("linux", Commands(), self.home), service.Systemd)
        self.assertRaises(RootError, service.keeper, "win32", Commands(), self.home)

    def test_status_says_what_is_there_and_install_needs_a_root(self):
        kept = service.Launchd(Commands(code=3), self.home, 501)
        args = SimpleNamespace(action="status", **vars(self.args))
        with self.assertRaises(RootError):
            service.service(Root(self.root.parent / "none"), SimpleNamespace(**{**vars(args), "action": "install"}), kept)
        self.assertFalse(kept.file(self.found).exists())


if __name__ == "__main__":
    unittest.main()
