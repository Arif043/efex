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
LANGUAGES = ("de", "en", "tr")  # those the pages speak (kit/language.js); any other is asked in English
# The workspace's own pages: place in the address, picture, title in every language (as on their tiles).
OWN = [("_notes/", "knowledge", {"en": "Context", "de": "Kontext", "tr": "Bağlam"}),
       ("_inbox", "inbox", {"en": "Inbox", "de": "Eingang", "tr": "Gelen kutusu"}),
       ("_automations", "automations", {"en": "Automation", "de": "Automatisierung", "tr": "Otomasyon"}),
       ("_files", "files", {"en": "Files", "de": "Dateien", "tr": "Dosyalar"}),
       ("_store", "store", {"en": "Skill Store"}),
       ("_vault", "vault", {"en": "Vault", "de": "Tresor", "tr": "Kasa"}),
       ("_backups", "backups", {"en": "Backups", "tr": "Yedekler"}),
       ("_record", "record", {"en": "Record", "de": "Protokoll", "tr": "Kayıt defteri"}),
       ("_monitor", "monitor", {"en": "Activity Monitor", "de": "Systemanzeige", "tr": "Etkinlik Monitörü"}),
       ("_users", "users", {"en": "Users", "de": "Benutzer", "tr": "Kullanıcılar"}),
       ("_settings", "settings", {"en": "Settings", "de": "Einstellungen", "tr": "Ayarlar"})]


def _asked(language: str) -> str:
    """The language of ours a page asks in: "de-DE" is "de"."""
    code = language.lower()[:2]
    return code if code in LANGUAGES else "en"


def _named(words: str, *names: str) -> bool:
    return any(words in name.casefold() for name in names if name)


def _own(words: str, language: str) -> list[dict]:
    """A page is found by its name in any language and shown in the one asked."""
    return [{"kind": "app", "title": spoken(titles, _asked(language)), "detail": "", "picture": f"/img/icons/{picture}.png",
             "open": f"/{place}"} for place, picture, titles in OWN if _named(words, *titles.values())]


def _apps(root: Root, words: str, language: str) -> list[dict]:
    found = []
    for app in described(root):
        title = spoken(app["title"], _asked(language))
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
