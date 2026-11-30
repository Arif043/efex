"""The voice of the agent in a call: a model that hears and speaks at once, so the two can talk like people.

Such a model runs at a provider. aios knows a provider as a Voice: given what the agent is to know, it opens
a session the browser talks to directly, so the sound takes the short way. The key of the provider stays
here; the browser gets only a pass for the one session. Another provider is another Voice in VOICES."""
from __future__ import annotations

import json
import ssl
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Protocol

from root import RootError

KEY_FILE = "voice.key"  # in the root's folder, readable by its owner only
# What every voice may do besides talking: give work to the workspace's agent, which takes its time.
HAND_OVER = {"name": "hand_over", "description": "Give a task to the workspace's agent, which can read and change what the apps keep. "
             "It takes a while: say that you are on it, go on talking, and tell the result when it arrives.",
             "task": "The task in full sentences, with every name, amount and date it needs."}


@dataclass(frozen=True)
class Brief:
    """What the voice is to know before it speaks."""
    instruction: str


class Voice(Protocol):
    name: str

    def session(self, brief: Brief) -> dict:
        """What the browser needs to talk to the provider: {"provider": name, …}, as the page's line of that
        name reads it (web/static/js/lines.js)."""


# Where macOS and Linux keep the authorities they trust, for a Python that was installed without any.
STORES = ("/etc/ssl/cert.pem", "/etc/ssl/certs/ca-certificates.crt")


def _trusting() -> ssl.SSLContext:
    context = ssl.create_default_context()
    if not context.cert_store_stats()["x509_ca"]:
        for store in filter(lambda path: Path(path).is_file(), STORES):
            context.load_verify_locations(store)
    return context


def _posted(url: str, body: dict, headers: dict) -> dict:
    """The provider's answer. What it refuses is raised with its own words, e.g. that the key is not valid."""
    request = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers={"Content-Type": "application/json", **headers})
    try:
        with urllib.request.urlopen(request, timeout=20, context=_trusting()) as answer:
            return json.loads(answer.read())
    except urllib.error.HTTPError as refused:
        words = refused.read().decode("utf-8", "replace")
        raise ValueError((json.loads(words).get("error") or {}).get("message", words) if words.startswith("{") else f"HTTP {refused.code}") from None


class GeminiLive:
    """Gemini's Live API. The browser opens a WebSocket with a token that is good for one session."""
    name, MODEL = "gemini", "gemini-3.8-live"
    TOKENS = "https://generativelanguage.googleapis.com/v1beta/auth_tokens"
    SOCKET = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained"

    def __init__(self, key: str, model: str = "", post: Callable[[str, dict, dict], dict] = _posted) -> None:
        self._key, self._model, self._post = key, model or self.MODEL, post

    def _setup(self, brief: Brief) -> dict:
        tool = {"name": HAND_OVER["name"], "description": HAND_OVER["description"], "parameters": {
            "type": "OBJECT", "properties": {"task": {"type": "STRING", "description": HAND_OVER["task"]}}, "required": ["task"]}}
        return {"model": f"models/{self._model}", "generationConfig": {"responseModalities": ["AUDIO"]},
                "systemInstruction": {"parts": [{"text": brief.instruction}]}, "tools": [{"functionDeclarations": [tool]}],
                "inputAudioTranscription": {}, "outputAudioTranscription": {}}

    def session(self, brief: Brief) -> dict:
        try:
            token = self._post(self.TOKENS, {"uses": 1}, {"x-goog-api-key": self._key})["name"]
        except (urllib.error.URLError, KeyError, ValueError) as error:
            raise RootError(f"Gemini gave no session: {error}") from None
        return {"provider": self.name, "url": f"{self.SOCKET}?access_token={token}", "setup": self._setup(brief)}


VOICES = {GeminiLive.name: GeminiLive}


class VoiceKey:
    """The provider's key, in a file of the root that only its owner reads. It is never printed."""

    def __init__(self, folder: Path) -> None:
        self._path = folder / KEY_FILE

    def read(self) -> str:
        return self._path.read_text(encoding="utf-8").strip() if self._path.is_file() else ""

    def keep(self, key: str) -> None:
        self._path.touch(mode=0o600, exist_ok=True)
        self._path.chmod(0o600)
        self._path.write_text(key.strip() + "\n", encoding="utf-8")

    def forget(self) -> None:
        self._path.unlink(missing_ok=True)


def voice_of(setting: dict, key: str) -> Voice | None:
    """The voice a root has, or none: no provider chosen, or no key for it."""
    made = VOICES.get(setting.get("provider", ""))
    return made(key, setting.get("model", "")) if made and key else None
