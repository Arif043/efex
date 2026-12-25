"""The agent's voice in a call: which provider a root has, that its key is an entry of the vault, and what a
session hands to the browser."""
import unittest
from unittest import mock

from test_vault import SEALS, VaultBase

import call_commands  # noqa: E402
import vault_commands  # noqa: E402
import voice_commands  # noqa: E402
from calls import Calls  # noqa: E402
from root import RootError  # noqa: E402
from voices import Brief, GeminiLive, voice_of  # noqa: E402


@SEALS
class TestVoices(VaultBase):
    def choose(self, **options):
        return self.run_command(voice_commands.voice, **{"provider": None, "key": "", "model": "", "off": False, **options})

    def test_a_root_has_no_voice_until_a_provider_and_an_entry_of_the_vault_are_chosen(self):
        self.assertIn("No voice of a provider", self.choose())
        self.assertEqual(call_commands.view(self.root)["voice"], "")
        for options in ({"provider": "gemini"}, {"provider": "gemini", "key": "google-ai"}):
            with self.assertRaisesRegex(RootError, "entry of the vault"):
                self.choose(**options)
        self.put()
        said = self.choose(provider="gemini", key="google-ai")
        self.assertIn("through gemini", said)
        self.assertNotIn("secret-key", said)
        shown = call_commands.view(self.root)
        self.assertEqual((shown["voice"], shown["voicing"]), ("gemini", {"providers": ["gemini"], "provider": "gemini", "key": "google-ai", "entries": ["google-ai"]}))

    def test_the_key_is_named_in_the_settings_and_kept_by_the_vault(self):
        self.put()
        self.choose(provider="gemini", key="google-ai")
        self.assertEqual(self.root.setting("voice"), {"provider": "gemini", "key": "google-ai"})
        self.assertNotIn("secret-key", (self.root.folder / "efex.json").read_text())
        self.choose(off=True)
        self.assertEqual((self.root.setting("voice"), vault_commands.opened(self.root).has("google-ai")), ({}, True))

    def test_a_provider_without_a_key_is_no_voice(self):
        self.assertIsNone(voice_of({"provider": "gemini"}, ""))
        self.assertIsNone(voice_of({"provider": "unknown"}, "key"))

    def test_gemini_gives_the_browser_a_pass_for_one_session_and_never_the_key(self):
        asked = []
        post = lambda url, body, headers: asked.append((url, body, headers)) or {"name": "auth_tokens/once"}  # noqa: E731
        session = GeminiLive("secret-key", post=post).session(Brief("You are on the phone."))
        self.assertEqual((asked[0][1], asked[0][2]), ({"uses": 1}, {"x-goog-api-key": "secret-key"}))
        self.assertTrue(session["url"].endswith("?access_token=auth_tokens/once"))
        self.assertNotIn("secret-key", str(session))
        setup = session["setup"]
        self.assertEqual((setup["systemInstruction"]["parts"][0]["text"], setup["tools"][0]["functionDeclarations"][0]["name"],
                          setup["generationConfig"]["responseModalities"]), ("You are on the phone.", "hand_over", ["AUDIO"]))

    def test_a_session_is_only_for_a_call_that_was_taken_and_tells_why_the_agent_called(self):
        self.put()
        self.choose(provider="gemini", key="google-ai")
        calls = Calls(self.desk)
        number = calls.ring("Offer expires", "Brandt has not answered.")
        with self.assertRaises(RootError):
            voice_commands.session(self.root, number)
        calls.answer(number, Calls.TAKEN)
        with mock.patch.object(GeminiLive, "session", lambda self, brief: {"said": brief.instruction}):
            said = voice_commands.session(self.root, number)["said"]
        self.assertIn("Why you called: Offer expires", said)
        self.assertIn("Brandt has not answered.", said)
        self.assertIn('workspace "Agency"', said)


if __name__ == "__main__":
    unittest.main()
