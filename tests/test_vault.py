"""The vault: values are sealed in the root, the key lies elsewhere, and no command shows a value."""
import importlib.util
import io
import json
import os
import stat
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from test_desk import DeskBase

import vault_commands  # noqa: E402
from desk import Desk  # noqa: E402
from key_rings import KeyFile, Keychain, key_ring  # noqa: E402
from root import Mount, RootError  # noqa: E402
from vault import EntryName, Vault  # noqa: E402

SEALS = unittest.skipUnless(importlib.util.find_spec("cryptography"), "needs requirements.txt")


class VaultBase(DeskBase):
    """A root whose vault keeps its key in a folder of the test, never in the keychain of who runs it."""
    def setUp(self):
        super().setUp()
        keys = tempfile.TemporaryDirectory()
        self.addCleanup(keys.cleanup)
        self.keys = Path(keys.name)
        patched = mock.patch.dict(os.environ, {"EFEX_KEYS": keys.name})
        patched.start()
        self.addCleanup(patched.stop)

    def run_command(self, command, typed="", **options):
        with redirect_stdout(io.StringIO()) as out, mock.patch("sys.stdin", io.StringIO(typed)):
            command(self.root, SimpleNamespace(**options))
        return out.getvalue()

    def put(self, name="google-ai", value="secret-key"):
        return self.run_command(vault_commands.vault_set, f"{value}\n", name=name)


@SEALS
class TestVault(VaultBase):
    def test_a_value_is_sealed_in_the_root_and_its_key_lies_elsewhere(self):
        said = self.put()
        self.assertNotIn("secret-key", said)
        self.assertNotIn(b"secret-key", (self.root.folder / "efex.sqlite").read_bytes())
        self.assertEqual(vault_commands.opened(self.root).get("google-ai"), "secret-key")
        key = self.keys / f"{self.desk.rows('select id from vault_ring')[0]['id']}.key"
        self.assertEqual((stat.S_IMODE(key.stat().st_mode), len(bytes.fromhex(key.read_text().strip()))), (0o600, 32))
        self.assertFalse(any(self.root.folder.glob("*.key")))

    def test_the_list_and_the_view_name_the_entries_and_never_a_value(self):
        self.assertIn("empty", self.run_command(vault_commands.vault))
        self.put()
        self.put("telegram", "other")
        shown = self.run_command(vault_commands.vault) + json.dumps(vault_commands.view(self.root))
        self.assertIn("google-ai", shown)
        self.assertNotIn("secret-key", shown)
        self.assertEqual(([entry["name"] for entry in vault_commands.view(self.root)["entries"]], vault_commands.view(self.root)["kept"]),
                         (["google-ai", "telegram"], "file"))

    def test_a_sealed_value_fits_its_name_only(self):
        self.put()
        self.desk.run("update vault set name = 'other'")
        with self.assertRaisesRegex(RootError, "does not open"):
            vault_commands.opened(self.root).get("other")

    def test_a_vault_whose_key_is_gone_makes_no_new_one_over_its_entries(self):
        self.put()
        for key in self.keys.glob("*.key"):
            key.unlink()
        for work in (lambda: self.put("more"), lambda: vault_commands.opened(self.root).get("google-ai")):
            with self.assertRaisesRegex(RootError, "not on this computer"):
                work()

    def test_names_are_plain_and_a_value_is_needed(self):
        for name in ("Google AI", "../x", ""):
            with self.assertRaises(RootError):
                self.put(name)
        with self.assertRaisesRegex(RootError, "No value"):
            self.put(value="")

    def test_an_entry_that_is_used_stays_until_nothing_names_it(self):
        self.put()
        self.root.keep("voice", {"provider": "gemini", "key": "google-ai"})
        self.assertEqual(vault_commands.view(self.root)["entries"][0]["used"], ["voice"])
        with self.assertRaisesRegex(RootError, "used by: voice"):
            self.run_command(vault_commands.vault_remove, name="google-ai")
        self.root.keep("voice", {})
        self.run_command(vault_commands.vault_remove, name="google-ai")
        self.assertEqual(vault_commands.view(self.root)["entries"], [])
        with self.assertRaises(RootError):
            self.run_command(vault_commands.vault_remove, name="google-ai")


@SEALS
class TestAppSecrets(VaultBase):
    """An app that names a secret in its contract gets the entry <app>.<secret> from the host."""
    def setUp(self):
        super().setUp()
        skill = self.root.folder / "_skills" / "vizyon-blog"  # a root serves only skills in its own folder
        skill.mkdir(parents=True)
        (skill / "app.json").write_text(json.dumps({"name": "vizyon-blog", "title": "Blog", "cli": ["python", "blog.py"], "static": "web",
                                                    "secrets": {"key": {"env": "VIZYON_BLOG_KEY", "title": "API key of the website"}}}))
        self.root.save("Agency", [Mount("blog", "_skills/vizyon-blog", "blog"), Mount("news", "_skills/vizyon-blog", "news", "News")])

    def test_an_app_gets_its_own_entry_once_it_is_in_the_vault(self):
        given = vault_commands.kept(self.root)
        self.assertEqual(given("blog", "key"), "")
        self.put("blog.key", "blog-secret")
        self.assertEqual((given("blog", "key"), given("news", "key")), ("blog-secret", ""))

    def test_the_vault_names_what_apps_need_and_do_not_have_and_never_a_value(self):
        self.put("blog.key", "blog-secret")
        shown = vault_commands.view(self.root)
        self.assertEqual([(entry["name"], entry["app"], entry["title"]) for entry in shown["missing"]], [("news.key", "News", "API key of the website")])
        self.assertEqual(shown["entries"][0]["used"], ["Blog"])
        said = self.run_command(vault_commands.vault)
        self.assertIn("missing: news.key", said)
        self.assertNotIn("blog-secret", said + json.dumps(shown))
        with self.assertRaisesRegex(RootError, "used by: Blog"):
            self.run_command(vault_commands.vault_remove, name="blog.key")

    def test_a_vault_that_cannot_be_opened_here_gives_nothing(self):
        self.put("blog.key", "blog-secret")
        for key in self.keys.glob("*.key"):
            key.unlink()
        self.assertEqual(vault_commands.kept(self.root)("blog", "key"), "")


class TestKeyRings(unittest.TestCase):
    def test_the_ring_is_the_keychain_on_a_mac_and_a_file_elsewhere_or_where_told(self):
        with mock.patch("shutil.which", lambda name: "/usr/bin/security"):
            self.assertIsInstance(key_ring({}, "darwin"), Keychain)
            self.assertIsInstance(key_ring({"EFEX_KEYS": "/keys"}, "darwin"), KeyFile)
        self.assertEqual(key_ring({"XDG_CONFIG_HOME": "/cfg"}, "linux")._folder, Path("/cfg/efex/keys"))

    def test_the_keychain_is_told_the_key_as_typed_text_never_as_an_argument(self):
        calls, kept = [], {}

        def run(command, input="", **_):
            calls.append(command)
            if command[1] == "-i":
                kept["key"] = input.split(" -w ")[1].strip()
            return SimpleNamespace(returncode=0 if kept else 44, stdout=kept.get("key", ""))

        ring = Keychain(run)
        self.assertIsNone(ring.read("v1"))
        ring.keep("v1", b"\x01" * 32)
        self.assertEqual(ring.read("v1"), b"\x01" * 32)
        self.assertFalse(any("01" * 32 in part for command in calls for part in command))

    def test_a_key_kept_while_efex_was_called_aios_is_read_and_kept_under_the_new_name(self):
        kept = {("aios-vault", "v1"): "02" * 32}

        def run(command, input="", **_):
            if command[1] == "-i":
                parts = input.split()
                kept[(parts[parts.index("-s") + 1], parts[parts.index("-a") + 1])] = parts[parts.index("-w") + 1]
                return SimpleNamespace(returncode=0, stdout="")
            found = kept.get((command[command.index("-s") + 1], command[command.index("-a") + 1]))
            return SimpleNamespace(returncode=0 if found else 44, stdout=found or "")

        self.assertEqual(Keychain(run).read("v1"), b"\x02" * 32)
        self.assertEqual((kept[("efex-vault", "v1")], kept[("aios-vault", "v1")]), ("02" * 32, "02" * 32))
        self.assertIsNone(Keychain(run).read("v2"))

    def test_the_keys_and_the_folder_named_while_efex_was_called_aios_are_still_found(self):
        self.assertEqual(key_ring({"AIOS_KEYS": "/old"}, "linux")._folder, Path("/old"))
        with tempfile.TemporaryDirectory() as settings:
            (Path(settings) / "aios" / "keys").mkdir(parents=True)
            (Path(settings) / "aios" / "keys" / "v1.key").write_text("03" * 32)
            ring = key_ring({"XDG_CONFIG_HOME": settings}, "linux")
            self.assertEqual((ring.read("v1"), (Path(settings) / "aios").exists()), (b"\x03" * 32, False))

    def test_a_vault_works_with_any_cipher_it_is_given(self):
        class Plain:
            def __init__(self, key): pass
            def sealed(self, name, value): return value[::-1]
            def opened(self, name, sealed): return sealed[::-1]
        with tempfile.TemporaryDirectory() as folder:
            vault = Vault(Desk(Path(folder)), KeyFile(Path(folder) / "keys"), Plain)
            vault.put(EntryName("a"), "value")
            self.assertEqual((vault.get("a"), vault.get("missing"), vault.has("a")), ("value", "", True))


if __name__ == "__main__":
    unittest.main()
