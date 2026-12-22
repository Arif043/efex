"""Choosing an agent when the caller leaves the choice open: each new conversation goes to the
next agent in turn, so that their quotas are used alike. Nothing is counted or remembered beyond
whose turn it is."""
from __future__ import annotations

from .agent import Agent

AUTO = "auto"  # the agent name that means: let the router choose


class RoundRobin:
    def __init__(self) -> None:
        self._next = 0

    def pick(self, agents: list[Agent], skip: tuple[str, ...] = ()) -> Agent | None:
        """The next agent that can be started, takes turns and is not skipped. None if there is no such agent."""
        usable = [agent for agent in agents if agent.in_turn and agent.available() and agent.name not in skip]
        if not usable:
            return None
        if len(usable) > 1:  # one nobody signed in to is passed over; if that is every one, its own words say what is missing
            usable = [agent for agent in usable if agent.ready()] or usable
        chosen = usable[self._next % len(usable)]
        self._next += 1
        return chosen


HANDOVER = """This conversation was held with another assistant, which has used up its quota. Carry on from it.
Its last answer may be cut off, and the last request may be carried out in part: look before you do anything twice.

{said}

The user's last message:
"""
MAX_SAID, MAX_CHARS = 12, 1500


def handover(said: list) -> str:
    """What the next agent is told about a conversation it takes over: the last things that were said."""
    lines = [f"{who}: {text.strip()[:MAX_CHARS]}" for who, text in said[-MAX_SAID:] if text.strip()]
    return HANDOVER.format(said="\n".join(lines) or "(nothing yet)")
