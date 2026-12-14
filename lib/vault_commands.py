"""Commands for the vault of a workspace: list its entries, set one, remove one. No command prints a value:
whoever needs one (voice_commands.py) takes it from the vault itself. An app that names a secret in its contract
(app.json, "secrets") is given the value of the entry <app>.<secret> by the host at every call (kept)."""
from __future__ import annotations

import getpass
import sys

from desk import Desk
from key_rings import key_ring
from apps import contract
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


def entry_of(app: str, secret: str) -> str:
    """The entry that holds a secret of an app, e.g. blog.key: the app's name keeps two apps of one skill apart."""
    return f"{app}.{secret}"


def kept(root: Root):
    """(app, secret) -> its value, or empty while the entry is missing or the vault cannot be opened here.
    The host asks at every call, so a value put in while it runs is used at once."""
    def value(app: str, secret: str) -> str:
        try:
            return opened(root).get(entry_of(app, secret))
        except RootError:
            return ""
    return value


def wanted(root: Root) -> list[dict]:
    """The entries the apps of the root name in their contracts: name, the app's title, what the secret is."""
    found = []
    for mount in root.mounts():
        try:
            app = contract(root, mount)
        except RootError:  # an app that cannot be read names nothing; the dashboard says what is wrong with it
            continue
        found += [{"name": entry_of(mount.name, secret), "app": mount.title or app.title, "title": given.title}
                  for secret, given in app.secrets.items()]
    return found


def used(root: Root, name: str) -> list[str]:
    """What takes this entry: a setting of the root, or an app by its title."""
    return [user for setting, user in USERS.items() if root.setting(setting).get("key") == name] + \
        [entry["app"] for entry in wanted(root) if entry["name"] == name]


def listed(root: Root) -> list[dict]:
    return [{**entry, "used": used(root, entry["name"])} for entry in opened(root).entries()]


def missing(root: Root) -> list[dict]:
    """What an app needs and the vault does not hold yet."""
    vault = opened(root)
    return [entry for entry in wanted(root) if not vault.has(entry["name"])]


def vault(root: Root, args) -> None:
    entries = listed(root)
    for entry in entries:
        print(f"{entry['name']}  (changed {entry['changed'][:10]}{', used by: ' + ', '.join(entry['used']) if entry['used'] else ''})")
    if not entries:
        print("The vault is empty. Put a value in: vault-set <name>")
    for entry in missing(root):
        print(f"missing: {entry['name']}  ({entry['app']} needs it; put it in with vault-set {entry['name']})")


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
    return {"entries": listed(root), "missing": missing(root), "kept": key_ring().name}


def _name_options(p) -> None:
    p.add_argument("name", help="name of the entry, e.g. google-ai")


GUIDE = {
    "vault": ("the names of what the vault keeps sealed: keys of providers, tokens; a value is never shown", "vault", vault),
    "vault-set": ("put a value into the vault under a name; it is asked for, never given as an argument", "vault-set google-ai", vault_set),
    "vault-remove": ("remove an entry of the vault that nothing uses", "vault-remove google-ai", vault_remove),
}
OPTIONS = {"vault-set": _name_options, "vault-remove": _name_options}
