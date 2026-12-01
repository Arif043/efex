"""Speech to text for voice memos, on this computer: the recording never leaves it.

Uses whisper.cpp (`whisper-cli`) with a model file, and `ffmpeg` to turn what a browser records into
the WAV whisper reads. Without them the frontend offers no dictation; the recording is attached instead."""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from .contract import HostError

MODEL_ENV = "CRM_WHISPER_MODEL"
MODEL_PLACES = (".cache/whisper/ggml-*.bin", ".cache/whisper.cpp/ggml-*.bin", ".cache/*/models/ggml-*.bin")
SECONDS = 180
NOISE = re.compile(r"\[[A-Z_ ]+\]|\([a-z ]+\)")  # [BLANK_AUDIO], (music)


def find_model(home: Path) -> Path | None:
    """The model named in $CRM_WHISPER_MODEL, else the first one in the usual cache folders."""
    named = os.environ.get(MODEL_ENV)
    found = [Path(named).expanduser()] if named else sorted(p for place in MODEL_PLACES for p in home.glob(place))
    return next((path for path in found if path.is_file()), None)


class Transcriber:
    def __init__(self, whisper: str | None, converter: str | None, model: Path | None, run=subprocess.run) -> None:
        self._whisper, self._converter, self._model, self._run = whisper, converter, model, run

    def available(self) -> bool:
        return bool(self._whisper and self._converter and self._model)

    def _done(self, command: list[str]) -> str:
        result = self._run(command, capture_output=True, text=True, timeout=SECONDS, stdin=subprocess.DEVNULL)
        if result.returncode != 0:
            raise HostError(f"{Path(command[0]).name} failed: {(result.stderr or '').strip()[-200:]}")
        return result.stdout

    def text(self, audio: bytes, language: str = "") -> str:
        if not self.available():
            raise HostError("No speech recognition on this computer: whisper-cli, ffmpeg and a model are needed")
        spoken = language if re.fullmatch(r"[a-z]{2}", language) else "auto"
        with tempfile.TemporaryDirectory() as folder:
            source, wav = Path(folder) / "memo", Path(folder) / "memo.wav"
            source.write_bytes(audio)
            self._done([self._converter, "-loglevel", "error", "-y", "-i", str(source), "-ar", "16000", "-ac", "1", str(wav)])
            heard = self._done([self._whisper, "-m", str(self._model), "-l", spoken, "-nt", "-np", "-f", str(wav)])
        return " ".join(NOISE.sub("", heard).split())


def local_transcriber() -> Transcriber:
    return Transcriber(shutil.which("whisper-cli"), shutil.which("ffmpeg"), find_model(Path.home()))
