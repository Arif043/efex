"""The chats with the agent of the workspace, kept in the root's store (desk.py): what a person wrote and what the
agent answered, so a chat is there again in another tab, on another device and after the host started anew.

A chat belongs to the account that began it. Under which session the agent knows it is kept too: with it the
agent goes on where it stopped (host/keeping.py says what a host asks of a keeper)."""
from __future__ import annotations

import json

from desk import Desk, now
from host import HostError
from host.keeping import Keeper

TITLE = 60  # letters of the first message a chat is called by
SHARED = "*"  # in place of an account: a chat of the workspace itself, the run of an automation, open to every account


class Chats(Keeper):
    def __init__(self, desk: Desk, app: str = "efex") -> None:
        self._desk, self._app = desk, app

    def keeps(self, app: str) -> bool:
        return app == self._app

    def _owned(self, chat: str, user: str) -> dict | None:
        """The chat, or None if there is none yet. Somebody else's is refused; one of the workspace is everybody's."""
        found = next(iter(self._desk.rows("select * from chats where id = ?", chat)), None)
        if found and found["user"] not in (user, SHARED):
            raise HostError("This chat belongs to another account.")
        return found

    def begin(self, chat: str, user: str, asked: str, message: str, files: list) -> None:
        if not self._owned(chat, user):
            title = " ".join(message.split())[:TITLE] or "Chat"
            self._desk.run("insert into chats (id, user, title, asked, created, changed) values (?, ?, ?, ?, ?, ?)", chat, user, title, asked, now(), now())
        self._desk.run("update chats set asked = ?, changed = ? where id = ?", asked, now(), chat)
        self._turn(chat, "user", {"text": message, "files": files})

    def _turn(self, chat: str, role: str, body: dict) -> None:
        self._desk.run("insert into chat_turns (chat, role, body) values (?, ?, ?)", chat, role, json.dumps(body, ensure_ascii=False))

    def answered(self, chat: str, events: list[dict]) -> None:
        if events:
            self._turn(chat, "agent", {"events": events})

    def memory(self, chat: str) -> tuple[str, str] | None:
        found = self._desk.rows("select agent, session from chats where id = ? and session != ''", chat)
        return (found[0]["agent"], found[0]["session"]) if found else None

    def remember(self, chat: str, agent: str, session: str) -> None:
        self._desk.run("update chats set agent = ?, session = ? where id = ?", agent, session, chat)

    def listed(self, user: str) -> list[dict]:
        return self._desk.rows("select id, title, changed from chats where user = ? order by changed desc, rowid desc limit 200", user)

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
