"""The agent's voice in a call: which provider a root has, that its key stays with the root, and what a
session hands to the browser."""
import io
import stat
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace
from unittest import mock

from test_desk import DeskBase

import call_commands  # noqa: E402
import voice_commands  # noqa: E402
from calls import Calls  # noqa: E402
from root import RootError  # noqa: E402
from voices import Brief, GeminiLive, VoiceKey, voice_of  # noqa: E402


class TestVoices(DeskBase):
    def choose(self, key="secret-key\n", **options):
        args = SimpleNamespace(**{"provider": None, "model": "", "off": False, **options})
        with redirect_stdout(io.StringIO()) as out, mock.patch("sys.stdin", io.StringIO(key)):
            voice_commands.voice(self.root, args)
        return out.getvalue()

    def test_a_root_has_no_voice_until_a_provider_and_its_key_are_given(self):
        self.assertIn("No voice of a provider", self.choose())
        self.assertEqual(call_commands.view(self.root)["voice"], "")
        said = self.choose(provider="gemini")
        self.assertIn("through gemini", said)
        self.assertNotIn("secret-key", said)
        self.assertEqual(call_commands.view(self.root)["voice"], "gemini")

    def test_the_key_lies_with_the_root_for_its_owner_only_and_not_in_its_settings(self):
        self.choose(provider="gemini")
        path = self.root.folder / "voice.key"
        self.assertEqual((VoiceKey(self.root.folder).read(), stat.S_IMODE(path.stat().st_mode)), ("secret-key", 0o600))
        self.assertNotIn("secret-key", (self.root.folder / "aios.json").read_text())
        self.choose(off=True)
        self.assertEqual((path.exists(), self.root.setting("voice")), (False, {}))

    def test_a_provider_without_a_key_is_no_voice(self):
        with self.assertRaises(RootError):
            self.choose(key="\n", provider="gemini")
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
        self.choose(provider="gemini")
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
