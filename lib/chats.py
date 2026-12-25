"""The chats with the agent of the workspace, kept in the root's store (desk.py): what a person wrote and what the
agent answered, so a chat is there again in another tab, on another device and after the host started anew.

A chat belongs to the account that began it. Under which session the agent knows it is kept too: with it the
agent goes on where it stopped (host/keeping.py says what a host asks of a keeper).

Beside what was said a chat keeps what a list of chats shows: its name, the apps whose agents worked in it and
whether its last answer ended in an error."""
from __future__ import annotations

import json

from desk import Desk, now
from host import HostError
from host.keeping import NAME, Keeper

BEGAN = 1500  # letters of the first message and of its answer an agent reads to name a chat
LISTED = "id, title, changed, apps, state"
GROWN = """
alter table chats add column apps text not null default '[]';
alter table chats add column state text not null default '';
alter table chats add column named integer not null default 0;
"""
SHARED = "*"  # in place of an account: a chat of the workspace itself, the run of an automation, open to every account


def _cut(message: str) -> str:
    """How a message begins, as the name of its chat until it has one of its own: whole words, and a mark if more follows."""
    text = " ".join(message.split())
    return text if len(text) <= NAME else text[:NAME].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


def _apps(events: list[dict]) -> list[str]:
    """The apps whose agents worked in an answer, in the order they began."""
    return list(dict.fromkeys(event["detail"] for event in events if event["kind"] == "handed" and event["detail"]))


def _failed(events: list[dict]) -> bool:
    """Whether an answer ended in an error, or with work the check still found open."""
    last = events[-1] if events else {}
    return last.get("kind") == "error" or (last.get("kind"), last.get("id")) == ("gate", "open")


class Chats(Keeper):
    def __init__(self, desk: Desk, app: str = "efex") -> None:
        self._desk, self._app = desk, app
        if not any(column["name"] == "apps" for column in desk.rows("pragma table_info(chats)")):
            self._grow()

    def _grow(self) -> None:
        """A store of before chats knew their apps and how they stand: both are read from what was said."""
        with self._desk.db() as conn:
            conn.executescript(GROWN)
        for chat in self._desk.rows("select id from chats"):
            answers = [json.loads(turn["body"])["events"] for turn in self._desk.rows("select body from chat_turns where chat = ? and role = 'agent' order by id", chat["id"])]
            self._mark(chat["id"], _apps([event for events in answers for event in events]), bool(answers) and _failed(answers[-1]))

    def _mark(self, chat: str, apps: list[str], failed: bool) -> None:
        self._desk.run("update chats set apps = ?, state = ? where id = ?", json.dumps(apps), "failed" if failed else "", chat)

    def keeps(self, app: str) -> bool:
        return app == self._app

    def _owned(self, chat: str, user: str) -> dict | None:
        """The chat, or None if there is none yet. Somebody else's is refused; one of the workspace is everybody's."""
        found = next(iter(self._desk.rows("select * from chats where id = ?", chat)), None)
        if found and found["user"] not in (user, SHARED):
            raise HostError("This chat belongs to another account.")
        return found

    def open_to(self, chat: str, user: str) -> bool:
        try:
            self._owned(chat, user)
        except HostError:
            return False
        return True

    def begin(self, chat: str, user: str, asked: str, message: str, files: list) -> None:
        if not self._owned(chat, user):
            self._desk.run("insert into chats (id, user, title, asked, created, changed) values (?, ?, ?, ?, ?, ?)", chat, user, _cut(message) or "Chat", asked, now(), now())
        self._desk.run("update chats set asked = ?, changed = ? where id = ?", asked, now(), chat)
        self._turn(chat, "user", {"text": message, "files": files})

    def _turn(self, chat: str, role: str, body: dict) -> None:
        self._desk.run("insert into chat_turns (chat, role, body) values (?, ?, ?)", chat, role, json.dumps(body, ensure_ascii=False))

    def answered(self, chat: str, events: list[dict]) -> None:
        if not events:
            return
        self._turn(chat, "agent", {"events": events})
        before = self._desk.rows("select apps from chats where id = ?", chat)
        if before:
            self._mark(chat, list(dict.fromkeys([*json.loads(before[0]["apps"]), *_apps(events)])), _failed(events))

    def memory(self, chat: str) -> tuple[str, str] | None:
        found = self._desk.rows("select agent, session from chats where id = ? and session != ''", chat)
        return (found[0]["agent"], found[0]["session"]) if found else None

    def remember(self, chat: str, agent: str, session: str) -> None:
        self._desk.run("update chats set agent = ?, session = ? where id = ?", agent, session, chat)

    def listed(self, user: str, find: str = "") -> list[dict]:
        words = "%" + "".join("\\" + letter if letter in "%_\\" else letter for letter in json.dumps(find.strip(), ensure_ascii=False)[1:-1]) + "%"
        said = "select 1 from chat_turns where chat = chats.id and body like ? escape '\\'"  # as it is kept: text inside JSON
        found = self._desk.rows(f"select {LISTED} from chats where user = ? and (title like ? escape '\\' or exists ({said})) order by changed desc, rowid desc limit 200",
                                user, words, words)
        return [{**chat, "apps": json.loads(chat["apps"])} for chat in found]

    def unnamed(self, chat: str) -> str:
        if not self._desk.rows("select 1 from chats where id = ? and named = 0", chat):
            return ""
        turns = [(turn["role"], json.loads(turn["body"])) for turn in self._desk.rows("select role, body from chat_turns where chat = ? order by id", chat)]
        asked = next((body["text"] for role, body in turns if role == "user"), "")
        answer = next(("".join(event["text"] for event in body["events"] if event["kind"] == "text") for role, body in turns if role == "agent"), "")
        return f"Request: {asked[:BEGAN]}\n\nAnswer: {answer[:BEGAN]}" if asked.strip() and answer.strip() else ""

    def name(self, chat: str, title: str) -> None:
        self._desk.run("update chats set title = ?, named = 1 where id = ?", title, chat)

    def turns(self, chat: str, user: str) -> dict:
        found = self._owned(chat, user)
        if not found:
            raise HostError("No such chat")
        kept = self._desk.rows("select role, body from chat_turns where chat = ? order by id", chat)
        return {"id": chat, "agent": found["asked"], "turns": [{"role": turn["role"], **json.loads(turn["body"])} for turn in kept]}

    def remove(self, chat: str, user: str) -> bool:
        if not self._owned(chat, user):
            return False
        self._desk.run("delete from chat_turns where chat = ?", chat)
        return self._desk.run("delete from chats where id = ?", chat) == 1
