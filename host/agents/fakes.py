"""Stand-ins for an agent and its process, for the tests of whatever builds on these agents."""
from . import ASK, DONE, LIMIT, SESSION, TEXT, Agent, Event, Model


class FakeProcess:
    def __init__(self, lines, code=0):
        self.stdout, self.code, self.killed, self.given = self._lines(lines), code, False, ""
        self.ended = False
        self.stdin = self

    def _lines(self, lines):
        yield from lines
        self.ended = True

    def write(self, text):
        self.given += text

    def flush(self):
        pass

    def close(self):
        pass

    def wait(self, timeout=None):
        return self.code

    def poll(self):
        return self.code if self.ended or self.killed else None

    def kill(self):
        self.killed = True


class FakeAgent(Agent):
    """Speaks a tiny line language: "id x", "say text", "ask r1", "limit", "end"."""
    name, label, keeps_running, asks = "fake", "Fake", False, False

    def __init__(self):
        super().__init__("fake")
        self.started = []  # (session, model) of every start

    @property
    def sessions(self):
        return [session for session, _ in self.started]

    def available(self):
        return True

    def models(self):
        return (Model("", "Default"), Model("big", "Big"))

    def encode(self, message):
        return message

    def command(self, session, model):
        self.started.append((session, self.checked(model)))
        return ["fake", session, model]

    def events(self, line):
        if line.startswith("end"):
            return [Event(DONE)]
        if line.startswith("limit"):
            return [Event(LIMIT, "quota used up")]
        if line.startswith("id "):
            return [Event(SESSION, line.split()[1])]
        if line.startswith("ask "):
            return [Event(ASK, "rm x", line.split()[1], "{}")]
        return [Event(TEXT, line.strip()[4:])] if line.startswith("say ") else []


class StayingAgent(FakeAgent):
    name, keeps_running, asks = "staying", True, True

    def reply(self, asked, allow, answers=None):
        return f"<{asked.id}:{allow}:{answers}>" if answers else f"<{asked.id}:{allow}>"
