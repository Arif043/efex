"""What an agent does that works for another one is shown in the chat of the one it works for."""
import io
import threading
import unittest
from types import SimpleNamespace

from host.agents import AgentError, Event
from host.api import handle
from host.core import Request
from host.relay import Relay


def asked(body):
    return Request("POST", "chat", {}, {}, io.BytesIO(), 0, lambda: body, False, "agent")  # who comes with the key of the host


class Chat:
    """A chat whose agent says what it is given, when it is let."""
    def __init__(self, events, wait=None):
        self.events, self.wait, self.stopped = events, wait, []

    def stream(self, agent, message, chat, model):
        if not message:
            raise AgentError("Message is empty")
        for event in self.events:
            if self.wait:
                self.wait.wait(5)
            yield event

    def stop(self, chat):
        self.stopped.append(chat)


class TestRelay(unittest.TestCase):
    def setUp(self):
        self.host = SimpleNamespace(relay=Relay(), wake=lambda mount: None)
        self.attachments = SimpleNamespace(mention=lambda chat, named: "")

    def mount(self, name, chat, delegates=False):
        return SimpleNamespace(name=name, chat=chat, attachments=self.attachments, app=SimpleNamespace(delegates=delegates))

    def test_what_the_apps_agent_does_reaches_the_chat_it_works_for_as_it_happens(self):
        go = threading.Event()
        root = self.mount("efex", Chat([Event("tool", "ask kanban"), Event("text", "Done.")], go), delegates=True)
        kanban = self.mount("kanban", Chat([Event("agent", "claude"), Event("tool", "board add"), Event("text", "Card 3.")]))
        watched = handle(self.host, root, asked({"agent": "auto", "message": "a card", "chat": "c1"})).events
        working = handle(self.host, kanban, asked({"agent": "auto", "message": "add", "chat": "ask-1", "for": "c1"})).events
        self.assertEqual([event.kind for event in working], ["agent", "tool", "text"])  # its own reader gets all of it
        go.set()
        seen = [(event.kind, event.id, event.detail, event.text) for event in watched]
        handed = [event for event in seen if event[0] == "handed"]
        self.assertEqual(handed, [("handed", "tool", "kanban", "board add"), ("handed", "text", "kanban", "Card 3."), ("handed", "done", "kanban", "")])
        self.assertEqual([event[3] for event in seen if event[0] != "handed"], ["ask kanban", "Done."])

    def test_an_agent_nobody_watches_works_as_before(self):
        kanban = self.mount("kanban", Chat([Event("text", "Card 3.")]))
        self.assertEqual([event.text for event in handle(self.host, kanban, asked({"message": "add", "chat": "ask-1", "for": "gone"})).events], ["Card 3."])

    def test_an_error_of_the_watched_chat_is_raised_to_its_reader(self):
        root = self.mount("efex", Chat([]), delegates=True)
        with self.assertRaisesRegex(AgentError, "empty"):
            next(handle(self.host, root, asked({"message": "", "chat": "c1"})).events)

    def test_a_reader_that_goes_ends_the_answer(self):
        go = threading.Event()
        root = self.mount("efex", Chat([Event("text", "one"), Event("text", "two")], go), delegates=True)
        watched = handle(self.host, root, asked({"message": "go", "chat": "c1"})).events
        self.host.relay.tell("c1", Event("handed", "x", "text", "kanban"))
        next(watched)
        watched.close()
        go.set()
        self.assertEqual(root.chat.stopped, ["c1"])


if __name__ == "__main__":
    unittest.main()
