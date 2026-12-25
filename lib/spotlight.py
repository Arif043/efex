"""What Spotlight finds on every page the host serves (GET /spotlight): the workspace's own pages and its apps by
their name, the notes of the context by their words, and within the apps what each of them finds itself (the command
"search" of its contract), the chats of whoever asks and the files of the context. Each item says where it opens: an
address of the workspace's page, so a page of an app opened alone leads there too."""
from __future__ import annotations

import subprocess
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote

import file_commands
import note_overview
from apps import contract, described, spoken
from chats import Chats
from host import Cli, HostError
from host.finding import found as asked_of
from note_commands import files_of
from record import Record
from root import Root, RootError
from vault_commands import kept

MOST_APPS = 5
MOST_NOTES = 8
MOST_IN_APP = 4    # lines of one app, so none of them fills the list
MOST_WITHIN = 12   # of all apps together
MOST_CHATS = MOST_FILES = 4
LEAST_LETTERS = 2  # within the apps: one letter is in everything
SECONDS = 4        # an app that needs longer to search is left out: whoever types does not wait for it
ASK = {"kind": "ask", "title": "", "detail": "", "open": "/_agent"}  # the last line: the words as a task for the workspace's agent, in the page's language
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


def _in_app(root: Root, mount, words: str, language: str) -> list[dict]:
    """What one app finds, in the order it says, with the app's picture and its name beside each line."""
    app = contract(root, mount)
    if not app.search:
        return []
    secrets = kept(root)
    cli = Cli(app, root.workdir_of(mount), run=lambda *args, **options: subprocess.run(*args, **{**options, "timeout": SECONDS}),
              secrets=lambda secret: secrets(mount.name, secret))
    title, image = mount.title or spoken(app.title, _asked(language)), app.extra.get("image", "")
    return [{"kind": "entry", "title": one["title"], "detail": f"{title} · {one['detail']}" if one["detail"] else title,
             "open": f"/{mount.name}/{one['open']}".rstrip("/"), "picture": f"/apps/{mount.name}/{image}" if image else ""}
            for one in asked_of(app, cli, words)[:MOST_IN_APP]]


class Finder:
    """What the host asks (Host.finder): (words, language, user, within) -> items. An app whose search fails is
    noted in the record once, not at every letter that is typed."""

    def __init__(self, root: Root, desk) -> None:
        self._root, self._desk, self._noted = root, desk, set()

    def __call__(self, words: str, language: str, user: str, within: bool) -> list[dict]:
        if not within:
            return [*found(self._root, words, language), *([ASK] if words.strip() else [])]
        words = words.strip()
        if len(words) < LEAST_LETTERS:
            return []
        try:
            return [*self._apps(words, language), *self._chats(words, user), *self._files(words)]
        except (RootError, OSError):
            return []

    def _apps(self, words: str, language: str) -> list[dict]:
        def one(mount):
            try:
                return _in_app(self._root, mount, words, language)
            except (HostError, RootError, OSError, subprocess.TimeoutExpired) as error:
                self._note(mount.name, "It took too long" if isinstance(error, subprocess.TimeoutExpired) else str(error))
                return []
        mounts = self._root.mounts()
        with ThreadPoolExecutor(max_workers=max(1, min(8, len(mounts)))) as pool:  # each search is a process of its own
            answers = list(pool.map(one, mounts))
        return [item for items in answers for item in items][:MOST_WITHIN]

    def _note(self, app: str, why: str) -> None:
        if app not in self._noted:
            self._noted.add(app)
            Record(self._desk).add(app, "error", "search", f"Spotlight could not search this app: {why}")

    def _chats(self, words: str, user: str) -> list[dict]:
        return [{"kind": "chat", "title": chat["title"], "detail": chat["changed"][:10], "open": f"/_agent/{quote(chat['id'], safe='')}"}
                for chat in Chats(self._desk).listed(user, words)[:MOST_CHATS]]

    def _files(self, words: str) -> list[dict]:
        return [{"kind": "file", "title": file["title"], "detail": file["folder"], "open": f"/_notes/f/{quote(file['name'], safe='')}"}
                for file in file_commands.shelf_of(self._root).found(words, MOST_FILES)]
