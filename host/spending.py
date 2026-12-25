"""What the agents of a host use up: every answer is told to whoever listens to this host (events.py:
Subscriber.used), with the app whose agent gave it and the chat it was for. An app's agent that works for another
chat, because the agent there handed it a task, counts for that chat too: so what a run started is found with it."""
from __future__ import annotations


class Spending:
    def __init__(self, told=lambda **told: None) -> None:
        """told: gets every answer as app, chat, owner, agent, model, session, fresh and used (agents/usage.py)."""
        self._told, self._for = told, {}  # (app, chat) -> the chat it works for

    def handed(self, app: str, chat: str, to: str) -> None:
        """From now on the chat of this app works for that other chat, or for itself (to: "")."""
        if to:
            self._for[(app, chat)] = to
        else:
            self._for.pop((app, chat), None)

    def of(self, app: str):
        """What a chat of this app is given to say what an answer took (AgentChat.used)."""
        return lambda chat, **answer: self._told(app=app, chat=chat, owner=self._for.get((app, chat), chat), **answer)
