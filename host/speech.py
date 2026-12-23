"""Speech to text for what is spoken into the chat, on this computer: the sound never leaves it.

Uses whisper.cpp through the package pywhispercpp, which requirements.txt names, so it comes with the host. The
model is fetched once, when a host starts, into ~/.cache/whisper. A page sends sound as whisper reads it: 16-bit
numbers, 16 kHz, one channel, so nothing is converted here. While the model is not there the frontend offers no
dictation; a recording is attached instead."""
from __future__ import annotations

import os
import re
import shutil
import threading
import urllib.request
from importlib.util import find_spec
from pathlib import Path

from .contract import HostError

MODEL = "large-v3-turbo-q5_0"  # the strongest whisper that still writes while one speaks; 574 MB
MODEL_ENV = "EFEX_WHISPER_MODEL"  # a model file to use instead
SOURCE = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-{model}.bin"
RATE = 16000
NOISE = re.compile(r"\[[A-Z_ ]+\]|\([a-z ]+\)")  # [BLANK_AUDIO], (music)


def model_file(home: Path) -> Path:
    """The model named in $EFEX_WHISPER_MODEL, else the one efex fetches."""
    named = os.environ.get(MODEL_ENV)
    return Path(named).expanduser() if named else home / ".cache" / "whisper" / f"ggml-{MODEL}.bin"


def _fetched(url: str, file: Path) -> None:
    """The file from the address, whole or not at all."""
    file.parent.mkdir(parents=True, exist_ok=True)
    part = file.with_name(f"{file.name}.part")
    try:
        with urllib.request.urlopen(url, timeout=60) as response, part.open("wb") as kept:  # noqa: S310
            shutil.copyfileobj(response, kept, 1 << 20)
        part.replace(file)
    finally:
        part.unlink(missing_ok=True)


def _whisper(file: Path):
    """The model in memory, as a function (sound, language) -> the words whisper heard."""
    import numpy
    from pywhispercpp.model import Model

    model = Model(str(file), redirect_whispercpp_logs_to=None, print_progress=False, print_realtime=False)

    def heard(sound: bytes, language: str) -> str:
        samples = numpy.frombuffer(sound[:len(sound) & ~1], dtype="<i2").astype(numpy.float32) / 0x8000
        if len(samples) < RATE:  # whisper wants a second at least
            samples = numpy.concatenate((samples, numpy.zeros(RATE - len(samples), dtype=numpy.float32)))
        # no_context: every request stands alone, what another page said before is not carried into it
        return " ".join(segment.text for segment in model.transcribe(samples, language=language, no_context=True, print_progress=False))

    return heard


class Transcriber:
    """file: the model, or None where speech recognition is not installed. load: file -> (sound, language) -> words.
    fetch: (address, file), brings the model."""

    def __init__(self, file: Path | None, load=_whisper, fetch=_fetched) -> None:
        self._file, self._load, self._fetch = file, load, fetch
        self._hear, self._lock = None, threading.Lock()

    def available(self) -> bool:
        return bool(self._file and self._file.is_file())

    def prepare(self, say=lambda text: print(text, flush=True)) -> None:
        """Fetches the model if it is not there. A host does this once when it starts, beside its work."""
        if not self._file or self._file.is_file() or os.environ.get(MODEL_ENV):
            return
        say(f"Speech recognition: fetching the model {MODEL} (574 MB), once. Dictation is there when it is done.")
        try:
            self._fetch(SOURCE.format(model=MODEL), self._file)
        except OSError as error:
            return say(f"Speech recognition: the model could not be fetched ({error}). The next start tries again.")
        say("Speech recognition: the model is there.")

    def text(self, sound: bytes, language: str = "") -> str:
        """The words in the sound. One at a time: the model is one, and a second request waits for the first.
        No sound: the model is only loaded, so the first words do not wait for it."""
        if not self.available():
            raise HostError("No speech recognition on this computer yet: its model is not there")
        spoken = language if re.fullmatch(r"[a-z]{2}", language) else "auto"
        with self._lock:
            try:
                self._hear = self._hear or self._load(self._file)  # loaded with the first words, then kept
                heard = self._hear(sound, spoken) if sound else ""
            except HostError:
                raise
            except Exception as error:  # noqa: BLE001
                raise HostError(f"Speech recognition failed: {error}") from None
        return " ".join(NOISE.sub("", heard).split())


def local_transcriber() -> Transcriber:
    return Transcriber(model_file(Path.home()) if find_spec("pywhispercpp") else None)
