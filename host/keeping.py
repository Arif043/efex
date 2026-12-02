"""Chats that are kept: what was said stays when the tab closes and the host starts anew.

A host has a keeper or none (whoever starts it gives one). The keeper says for which apps it keeps chats. Of
those the host hands it every message of a person and what the agent answered, and asks it under which session
the agent knows a chat, so a conversation goes on after a new start. A chat belongs to the account that began
it: nobody else reads it, goes on with it or removes it."""
from __future__ import annotations

from typing import Iterator

from .agents import DONE, HANDED, SESSION, TEXT, Event
from .contract import HostError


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

    def listed(self, user: str) -> list[dict]:
        """The chats of this account, the one used last first."""
        return []

    def turns(self, chat: str, user: str) -> dict:
        """What was said in a chat of this account. Raises HostError for any other chat."""
        raise HostError("No such chat")

    def remove(self, chat: str, user: str) -> bool:
        return False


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
