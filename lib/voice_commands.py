"""Commands for the agent's voice in a call: choose the provider and give its key, and open a session for a call."""
from __future__ import annotations

import getpass
import sys

from apps import described
from calls import Calls
from desk import Desk
from root import Root, RootError
from voices import VOICES, Brief, VoiceKey, voice_of

SETTING = "voice"
INSTRUCTION = """You are the agent of the workspace "{title}" and you are on the phone with its user. You called them.

Why you called: {reason}
What you want to tell them, in your own spoken words, as soon as the call begins: {text}

How you talk: like a person on the phone. Short sentences, one thought at a time, in the language the user speaks.
No lists, no file names, no Markdown. If they cut in, stop and listen.

What you can do: you know what stands here and nothing else. You cannot look anything up or change anything yourself.
For that, use hand_over: it gives the task to the workspace's agent, which works through the apps. It takes a
while, so say that you are on it and keep talking. When the result arrives as a message in square brackets, tell
it in your own words. Never invent what an app holds.

The apps of this workspace:
{apps}"""


def _key() -> str:
    """Typed where nobody reads along, or piped in. Never an argument: those show up in the list of processes."""
    key = getpass.getpass("Key of the provider: ") if sys.stdin.isatty() else sys.stdin.readline()
    if not key.strip():
        raise RootError("No key given")
    return key.strip()


def voice(root: Root, args) -> None:
    """Shows which voice the agent has in a call; with an option, chooses the provider or takes the voice away."""
    keys = VoiceKey(root.folder)
    if args.off:
        keys.forget()
        root.keep(SETTING, {})
    elif args.provider:
        keys.keep(_key())
        root.keep(SETTING, {"provider": args.provider, **({"model": args.model} if args.model else {})})
    setting = root.setting(SETTING)
    has = voice_of(setting, keys.read())
    print(f"In a call the agent talks through {has.name}{' (' + setting['model'] + ')' if setting.get('model') else ''}." if has
          else "No voice of a provider: in a call the browser reads the agent's words aloud, and this computer writes down what the user says.")


def provider(root: Root) -> str:
    """The name of the voice the dashboard may ask a session of, or nothing."""
    has = voice_of(root.setting(SETTING), VoiceKey(root.folder).read())
    return has.name if has else ""


def _brief(root: Root, call: dict) -> Brief:
    apps = "\n".join(f"- {app['title']}: {app['purpose'] or app['description']}" for app in described(root)) or "- none yet"
    return Brief(INSTRUCTION.format(title=root.title(), reason=call["reason"], text=call["text"], apps=apps))


def session(root: Root, number: int) -> dict:
    """A session with the provider for one call, as the page's line reads it. Only for a call that was taken."""
    has = voice_of(root.setting(SETTING), VoiceKey(root.folder).read())
    call = Calls(Desk(root.folder)).get(number)
    if has is None or call is None or call["state"] != Calls.TAKEN:
        raise RootError("No voice for this call")
    return has.session(_brief(root, call))


def _voice_options(p) -> None:
    p.add_argument("--provider", choices=sorted(VOICES), help="whose model hears and speaks; its key is asked for, never given as an argument")
    p.add_argument("--model", default="", help="another model of the provider than its usual one")
    p.add_argument("--off", action="store_true", help="take the voice away and forget the key")


GUIDE = {"voice": ("which voice the agent has in a call: a provider's model that hears and speaks at once, or the browser's",
                   "voice --provider gemini", voice)}
OPTIONS = {"voice": _voice_options}
