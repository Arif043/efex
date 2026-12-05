"""Commands for the vault of a workspace: list its entries, set one, remove one. No command prints a value:
whoever needs one (voice_commands.py) takes it from the vault itself."""
from __future__ import annotations

import getpass
import sys

from desk import Desk
from key_rings import key_ring
from root import Root, RootError
from vault import EntryName, Vault

# The settings of the root that name an entry of the vault under "key" (root.py), and what each is called.
USERS = {"voice": "voice", "push": "pushes"}


def opened(root: Root) -> Vault:
    return Vault(Desk(root.folder), key_ring())


def _typed() -> str:
    """Typed where nobody reads along, or piped in. Never an argument: those show up in the list of processes."""
    value = getpass.getpass("Value: ") if sys.stdin.isatty() else sys.stdin.readline()
    return value.strip()


def used(root: Root, name: str) -> list[str]:
    return [user for setting, user in USERS.items() if root.setting(setting).get("key") == name]


def listed(root: Root) -> list[dict]:
    return [{**entry, "used": used(root, entry["name"])} for entry in opened(root).entries()]


def vault(root: Root, args) -> None:
    entries = listed(root)
    for entry in entries:
        print(f"{entry['name']}  (changed {entry['changed'][:10]}{', used by: ' + ', '.join(entry['used']) if entry['used'] else ''})")
    if not entries:
        print("The vault is empty. Put a value in: vault-set <name>")


def vault_set(root: Root, args) -> None:
    opened(root).put(EntryName(args.name), _typed())
    print(f"'{args.name}' is in the vault.")


def vault_remove(root: Root, args) -> None:
    users = used(root, args.name)
    if users:
        raise RootError(f"'{args.name}' is used by: {', '.join(users)}. Choose another entry there first.")
    opened(root).remove(args.name)
    print(f"'{args.name}' removed from the vault.")


def view(root: Root) -> dict:
    """What the page of the vault shows: names, never values, and where the key of the vault lies."""
    return {"entries": listed(root), "kept": key_ring().name}


def _name_options(p) -> None:
    p.add_argument("name", help="name of the entry, e.g. google-ai")


GUIDE = {
    "vault": ("the names of what the vault keeps sealed: keys of providers, tokens; a value is never shown", "vault", vault),
    "vault-set": ("put a value into the vault under a name; it is asked for, never given as an argument", "vault-set google-ai", vault_set),
    "vault-remove": ("remove an entry of the vault that nothing uses", "vault-remove google-ai", vault_remove),
}
OPTIONS = {"vault-set": _name_options, "vault-remove": _name_options}
