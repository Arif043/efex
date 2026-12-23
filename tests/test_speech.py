"""Speech to text of the host: the model is fetched once, loaded with the first words and asked one at a time."""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from host import HostError, Transcriber  # noqa: E402
from host.speech import MODEL, MODEL_ENV, model_file  # noqa: E402


class SpeechTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = Path(folder.name) / "whisper" / "ggml-model.bin"
        self.loaded, self.asked, self.said = [], [], []

    def transcriber(self, heard=" Guten [BLANK_AUDIO] Morgen. (music) ", fetch=None):
        def load(file):
            self.loaded.append(file)
            return lambda sound, language: (self.asked.append((sound, language)), heard)[1]
        return Transcriber(self.file, load, fetch or (lambda url, file: (file.parent.mkdir(parents=True), file.write_bytes(b"model"))))

    def test_without_the_package_or_the_model_there_is_no_speech_recognition(self):
        self.assertFalse(Transcriber(None).available())
        Transcriber(None).prepare(self.said.append)
        speech = self.transcriber()
        self.assertFalse(speech.available())
        with self.assertRaisesRegex(HostError, "model is not there"):
            speech.text(b"\0\0")
        self.assertEqual(self.said, [])

    def test_the_model_is_fetched_once_when_a_host_starts(self):
        fetched = []
        speech = self.transcriber(fetch=lambda url, file: (fetched.append(url), file.parent.mkdir(parents=True), file.write_bytes(b"model")))
        speech.prepare(self.said.append)
        speech.prepare(self.said.append)
        self.assertEqual(fetched, [f"https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-{MODEL}.bin"])
        self.assertTrue(speech.available())
        self.assertIn("the model is there", self.said[-1])

    def test_a_model_that_cannot_be_fetched_is_said_and_breaks_nothing(self):
        def fetch(url, file):
            raise OSError("no network")
        speech = self.transcriber(fetch=fetch)
        speech.prepare(self.said.append)
        self.assertFalse(speech.available())
        self.assertIn("could not be fetched (no network)", self.said[-1])

    def test_the_model_is_loaded_with_the_first_words_and_noise_is_left_out(self):
        speech = self.transcriber()
        speech.prepare(self.said.append)
        self.assertEqual(self.loaded, [])
        self.assertEqual((speech.text(b"ab", "de"), speech.text(b"cd", "german")), ("Guten Morgen.", "Guten Morgen."))
        self.assertEqual((self.loaded, self.asked), ([self.file], [(b"ab", "de"), (b"cd", "auto")]))

    def test_no_sound_only_loads_the_model(self):
        speech = self.transcriber()
        speech.prepare(self.said.append)
        self.assertEqual((speech.text(b""), self.loaded, self.asked), ("", [self.file], []))

    def test_a_model_that_breaks_is_an_error_of_the_host(self):
        def load(file):
            raise RuntimeError("bad file")
        self.file.parent.mkdir(parents=True)
        self.file.write_bytes(b"model")
        with self.assertRaisesRegex(HostError, "Speech recognition failed: bad file"):
            Transcriber(self.file, load).text(b"ab")

    def test_a_named_model_is_used_and_never_fetched(self):
        with mock.patch.dict("os.environ", {MODEL_ENV: str(self.file)}):
            self.assertEqual(model_file(Path("/home/x")), self.file)
            speech = self.transcriber(fetch=lambda url, file: self.fail("fetched"))
            speech.prepare(self.said.append)
        with mock.patch.dict("os.environ", clear=True):
            self.assertEqual(model_file(Path("/home/x")), Path(f"/home/x/.cache/whisper/ggml-{MODEL}.bin"))


if __name__ == "__main__":
    unittest.main()
