"""Commands for the agent's voice in a call: choose the provider and the entry of the vault that holds its key,
and open a session for a call."""
from __future__ import annotations

from apps import described
from calls import Calls
from desk import Desk
from root import Root, RootError
from vault_commands import opened
from voices import VOICES, Brief, voice_of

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


def _chosen(root: Root, args) -> dict:
    if not args.key or not opened(root).has(args.key):
        raise RootError("Name the entry of the vault that holds the provider's key: --key <name>. See 'vault'; put one in with 'vault-set <name>'.")
    return {"provider": args.provider, "key": args.key, **({"model": args.model} if args.model else {})}


def voice(root: Root, args) -> None:
    """Shows which voice the agent has in a call; with an option, chooses the provider or takes the voice away."""
    if args.off:
        root.keep(SETTING, {})
    elif args.provider:
        root.keep(SETTING, _chosen(root, args))
    setting, name = root.setting(SETTING), provider(root)
    print(f"In a call the agent talks through {name}{' (' + setting['model'] + ')' if setting.get('model') else ''}, with the key '{setting['key']}' of the vault." if name
          else "No voice of a provider: in a call the browser reads the agent's words aloud, and this computer writes down what the user says.")


def provider(root: Root) -> str:
    """The name of the voice the dashboard may ask a session of, or nothing. The key is not opened for this."""
    setting = root.setting(SETTING)
    return setting["provider"] if setting.get("provider") in VOICES and opened(root).has(setting.get("key", "")) else ""


def view(root: Root) -> dict:
    """What the settings show: the providers there are, and what is chosen."""
    setting = root.setting(SETTING)
    return {"providers": sorted(VOICES), "provider": setting.get("provider", ""), "key": setting.get("key", ""),
            "entries": [entry["name"] for entry in opened(root).entries()]}


def _brief(root: Root, call: dict) -> Brief:
    apps = "\n".join(f"- {app['title']}: {app['purpose'] or app['description']}" for app in described(root)) or "- none yet"
    return Brief(INSTRUCTION.format(title=root.title(), reason=call["reason"], text=call["text"], apps=apps))


def session(root: Root, number: int) -> dict:
    """A session with the provider for one call, as the page's line reads it. Only for a call that was taken."""
    setting = root.setting(SETTING)
    has = voice_of(setting, opened(root).get(setting.get("key", "")))
    call = Calls(Desk(root.folder)).get(number)
    if has is None or call is None or call["state"] != Calls.TAKEN:
        raise RootError("No voice for this call")
    return has.session(_brief(root, call))


def _voice_options(p) -> None:
    p.add_argument("--provider", choices=sorted(VOICES), help="whose model hears and speaks; needs --key")
    p.add_argument("--key", default="", help="the entry of the vault that holds the provider's key, see 'vault'")
    p.add_argument("--model", default="", help="another model of the provider than its usual one")
    p.add_argument("--off", action="store_true", help="take the voice away; the key stays in the vault")


GUIDE = {"voice": ("which voice the agent has in a call: a provider's model that hears and speaks at once, or the browser's",
                   "voice --provider gemini --key google-ai", voice)}
OPTIONS = {"voice": _voice_options}
