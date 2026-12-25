"""Chats that are kept: what was said stays when the tab closes and the host starts anew.

A host has a keeper or none (whoever starts it gives one). The keeper says for which apps it keeps chats. Of
those the host hands it every message of a person and what the agent answered, and asks it under which session
the agent knows a chat, so a conversation goes on after a new start. A chat belongs to the account that began
it: nobody else reads it, goes on with it or removes it.

A chat is listed by a name. Until its first answer is there that is how its first message begins; then an agent is
asked for a few words that say what it is about (named), once for every chat."""
from __future__ import annotations

from typing import Callable, Iterator

from .agents import DONE, HANDED, SESSION, TEXT, Event
from .contract import HostError

NAME = 60  # letters of a chat's name at most
NAMING = ("Name the conversation below in at most six words, in the language it is held in, so that the person finds it "
          "again in a list. Answer with the name alone: no quotation marks, no full stop, nothing before or after it. "
          "Read nothing and run nothing for it.\n\n")


class Keeper:
    def keeps(self, app: str) -> bool:
        """Whether the chats of the app mounted under this name are kept."""
        return False

    def begin(self, chat: str, user: str, asked: str, message: str, files: list) -> None:
        """A message of a person. asked: the agent they chose, e.g. "auto". Raises HostError for a chat of somebody else."""

    def answered(self, chat: str, events: list[dict]) -> None:
        """What the agent answered to the last message: its events, in order."""

    def memory(self, chat: str) -> tuple[str, str] | None:
        """(name of the agent, its session) the chat was last answered under, if any."""

    def remember(self, chat: str, agent: str, session: str) -> None:
        """The agent and its session the chat was answered under just now."""

    def listed(self, user: str, find: str = "") -> list[dict]:
        """The chats of this account, the one used last first: {"id", "title", "changed", "apps", "state"}. apps: the
        names of the apps whose agents worked in it. state: "failed" if the last answer ended in an error, else "".
        find: only those with these words in their name or in what was said."""
        return []

    def unnamed(self, chat: str) -> str:
        """What a chat that has no name of its own yet began with, the first message and the answer to it. Named
        already, or not answered yet: ""."""
        return ""

    def name(self, chat: str, title: str) -> None:
        """The name the chat is listed by from now on."""

    def turns(self, chat: str, user: str) -> dict:
        """What was said in a chat of this account. Raises HostError for any other chat."""
        raise HostError("No such chat")

    def open_to(self, chat: str, user: str) -> bool:
        """Whether this account may do something in the chat: it is its own, everybody's, or there is none yet."""
        return True

    def remove(self, chat: str, user: str) -> bool:
        return False


def _title(said: str) -> str:
    """The name in what an agent answered: its first line without marks around it. Too long to be a name: none."""
    line = next((line for line in said.splitlines() if line.strip()), "")
    title = " ".join(line.split()).strip("\"'`*#„“”‚‘’«» ").rstrip(".")
    return title if len(title) <= NAME else ""


def named(keeper: Keeper, chat: str, ask: Callable[[str], str]) -> bool:
    """Gives a chat that was answered and has no name of its own one. ask: puts a question to an agent and returns
    what it said. Whether the chat has a new name."""
    began = keeper.unnamed(chat)
    title = _title(ask(NAMING + began)) if began else ""
    if title:
        keeper.name(chat, title)
    return bool(title)


def _joins(last: dict | None, event: Event) -> bool:
    """Whether the event goes on with the text before it: text of the same agent comes in many small pieces."""
    text = event.kind == TEXT or (event.kind == HANDED and event.id == TEXT)
    return bool(text and last) and (last["kind"], last["id"], last["detail"]) == (event.kind, event.id, event.detail)


def recorded(keeper: Keeper, chat: str, events: Iterator[Event]) -> Iterator[Event]:
    """The events unchanged; when they end, however they end, the keeper gets them."""
    said: list[dict] = []
    try:
        for event in events:
            if event.kind not in (SESSION, DONE) and _joins(said[-1] if said else None, event):
                said[-1]["text"] += event.text
            elif event.kind not in (SESSION, DONE):
                said.append({"kind": event.kind, "text": event.text, "id": event.id, "detail": event.detail})
            yield event
    finally:
        keeper.answered(chat, said)
        getattr(events, "close", lambda: None)()  # the agent's turn ends with its reader
