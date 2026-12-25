"""What an agent says while it works, in one shape for every agent."""
from __future__ import annotations

from dataclasses import dataclass

SESSION, TEXT, TOOL, ERROR, DONE = "session", "text", "tool", "error", "done"
ASK, FRESH = "ask", "fresh"  # the agent asks for permission; a conversation without memory starts
GATE = "gate"  # the check after an answer found open work; id "open" when it is still there after the retry
LIMIT = "limit"  # the agent has used up its quota; from the service: the agent that is being left
AGENT = "agent"  # which agent answers from here on (its name)
USED = "used"  # what the answer took (usage.py); the service keeps it for itself, no chat shows it
HANDED = "handed"  # what another agent does that works for this one: id is the kind of its event, detail whose it is


@dataclass(frozen=True)
class Event:
    kind: str
    text: str = ""
    id: str = ""  # ASK: the request the answer belongs to
    detail: str = ""  # ASK: the tool input as JSON, handed back when the user allows; `questions` in it are put to the person
    used: object = None  # USED: usage.Used


class AgentError(Exception):
    """A request that cannot be carried out: unknown agent or model, empty message, agent busy."""
