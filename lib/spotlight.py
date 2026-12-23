"""What Spotlight finds on every page the host serves (GET /spotlight): the workspace's own pages and its apps by
their name, the notes of the context by their words. Each item says where it opens: an address of the
workspace's page, so a page of an app opened alone leads there too."""
from __future__ import annotations

from apps import described, spoken
from note_commands import files_of
import note_overview
from root import Root, RootError

MOST_APPS = 5
MOST_NOTES = 8
# The workspace's own pages: place in the address, picture, title in English and German (as on their tiles).
OWN = [("_notes/", "knowledge", "Context", "Kontext"), ("_inbox", "inbox", "Inbox", "Eingang"),
       ("_automations", "automations", "Automation", "Automatisierung"), ("_files", "files", "Files", "Dateien"),
       ("_store", "store", "Skill Store", "Skill Store"), ("_vault", "vault", "Vault", "Tresor"), ("_record", "record", "Record", "Protokoll"),
       ("_users", "users", "Users", "Benutzer"), ("_settings", "settings", "Settings", "Einstellungen")]


def _german(language: str) -> bool:
    return language.lower().startswith("de")


def _named(words: str, *names: str) -> bool:
    return any(words in name.casefold() for name in names if name)


def _own(words: str, language: str) -> list[dict]:
    return [{"kind": "app", "title": german if _german(language) else english, "detail": "", "picture": f"/img/icons/{picture}.png",
             "open": f"/{place}"} for place, picture, english, german in OWN if _named(words, english, german)]


def _apps(root: Root, words: str, language: str) -> list[dict]:
    found = []
    for app in described(root):
        title = spoken(app["title"], "de" if _german(language) else "en")
        if _named(words, title, app["name"], app["purpose"]):
            found.append({"kind": "app", "title": title, "detail": app["purpose"], "open": f"/{app['name']}",
                          "picture": f"/{app['base']}{app['image']}" if app["image"] else ""})
    return found


def _notes(root: Root, words: str) -> list[dict]:
    return [{"kind": "note", "title": note["title"], "detail": note["excerpt"], "open": f"/_notes/n/{note['id']}"}
            for note in note_overview.found(files_of(root), words)["notes"][:MOST_NOTES]]


def found(root: Root, words: str, language: str = "") -> list[dict]:
    """Apps and pages first, then notes. A root that cannot be read finds nothing rather than failing the page."""
    words = words.strip()
    if not words:
        return []
    try:
        apps = (_own(words.casefold(), language) + _apps(root, words.casefold(), language))[:MOST_APPS]
        return apps + _notes(root, words)
    except (RootError, OSError):
        return []
