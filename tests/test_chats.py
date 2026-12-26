"""Chats that are kept: what was said is there again in another tab and after a new start, for its account only."""
import io
import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace

from test_desk import DeskBase

from chats import Chats
from host import HostError
from host.agents import AGENT, FRESH, TEXT, AgentChat, Event, Pool
from host.agents.fakes import FakeAgent, FakeProcess
from host.access import AGENT as KEYED
from host.answers import Answers
from host.api import handle
from host.core import Request
from host.keeping import named, recorded


class TestChats(DeskBase):
    def test_a_chat_keeps_what_was_said_and_belongs_to_who_began_it(self):
        kept = Chats(self.desk)
        kept.begin("c1", "anna", "auto", "Lege in Kanban   eine Karte an", ["plan.pdf"])
        kept.answered("c1", [{"kind": "text", "text": "Done.", "id": "", "detail": ""}])
        kept.begin("c2", "ben", "claude", "Hello", [])
        self.assertEqual([(chat["id"], chat["title"]) for chat in kept.listed("anna")], [("c1", "Lege in Kanban eine Karte an")])
        self.assertEqual(kept.turns("c1", "anna"), {"id": "c1", "agent": "auto", "turns": [
            {"role": "user", "text": "Lege in Kanban   eine Karte an", "files": ["plan.pdf"]},
            {"role": "agent", "events": [{"kind": "text", "text": "Done.", "id": "", "detail": ""}]}]})
        for other in (lambda: kept.turns("c1", "ben"), lambda: kept.begin("c1", "ben", "auto", "mine now", []), lambda: kept.remove("c1", "ben")):
            with self.assertRaisesRegex(HostError, "another account"):
                other()

    def test_a_chat_is_listed_with_its_apps_and_how_its_last_answer_ended(self):
        kept, text = Chats(self.desk), lambda words: {"kind": "text", "text": words, "id": "", "detail": ""}
        kept.begin("c1", "anna", "auto", "Write a post", [])
        kept.answered("c1", [{"kind": "handed", "text": "draft", "id": "tool", "detail": "blog"}, {"kind": "handed", "text": "", "id": "done", "detail": "blog"},
                             {"kind": "error", "text": "The site did not answer", "id": "", "detail": ""}])
        self.assertEqual([(chat["apps"], chat["state"]) for chat in kept.listed("anna")], [(["blog"], "failed")])
        kept.begin("c1", "anna", "auto", "Again, and put a card on the board", [])
        kept.answered("c1", [{"kind": "handed", "text": "card", "id": "tool", "detail": "kanban"}, text("Done.")])
        self.assertEqual([(chat["apps"], chat["state"]) for chat in kept.listed("anna")], [(["blog", "kanban"], "")])

    def test_chats_are_found_by_their_name_and_by_what_was_said(self):
        kept = Chats(self.desk)
        for chat, message, answer in (("c1", "Write a post", "It says \"50%\" of all cafés"), ("c2", "Who is due today?", "Nobody.")):
            kept.begin(chat, "anna", "auto", message, [])
            kept.answered(chat, [{"kind": "text", "text": answer, "id": "", "detail": ""}])
        found = lambda words: sorted(chat["id"] for chat in kept.listed("anna", words))  # noqa: E731
        self.assertEqual([found(words) for words in ("", "post", "cafés", '"50%"', "5_%", "due TODAY", "board")], [["c1", "c2"], ["c1"], ["c1"], ["c1"], [], ["c2"], []])

    def test_a_chat_is_called_by_how_it_began_until_an_agent_named_it_once(self):
        kept, asked = Chats(self.desk), []
        kept.begin("c1", "anna", "auto", "Erstelle eine neue Automatisierung, die Blog-Beiträge über das Thema KI schreibt", [])
        self.assertEqual(kept.listed("anna")[0]["title"], "Erstelle eine neue Automatisierung, die Blog-Beiträge über…")
        self.assertFalse(named(kept, "c1", asked.append))  # nothing answered yet: nobody is asked
        kept.answered("c1", [{"kind": "tool", "text": "efex automations", "id": "", "detail": ""}, {"kind": "text", "text": "It runs every Monday.", "id": "", "detail": ""}])
        self.assertTrue(named(kept, "c1", lambda words: asked.append(words) or '\n **"Blog-Automatisierung anlegen."**\nMore words.'))
        self.assertTrue(asked[0].endswith("Request: Erstelle eine neue Automatisierung, die Blog-Beiträge über das Thema KI schreibt\n\nAnswer: It runs every Monday."))
        self.assertEqual(kept.listed("anna")[0]["title"], "Blog-Automatisierung anlegen")
        self.assertFalse(named(kept, "c1", asked.append))  # it has its name
        self.assertEqual(len(asked), 1)

    def test_an_answer_that_is_no_name_leaves_the_chat_as_it_was_called(self):
        kept = Chats(self.desk)
        kept.begin("c1", "anna", "auto", "Hello", [])
        kept.answered("c1", [{"kind": "text", "text": "Hi.", "id": "", "detail": ""}])
        for said in ("", "I would call this conversation a first greeting between a person and the agent of the workspace."):
            self.assertFalse(named(kept, "c1", lambda words, said=said: said))
        self.assertEqual(kept.listed("anna")[0]["title"], "Hello")

    def test_a_store_of_before_learns_the_apps_and_the_state_from_what_was_said(self):
        with self.desk.db() as conn:
            conn.executescript("drop table chats; create table chats (id text primary key, user text not null, title text not null, asked text not null, "
                               "agent text not null default '', session text not null default '', created text not null, changed text not null);")
            conn.execute("insert into chats (id, user, title, asked, created, changed) values ('c1', 'anna', 'Old', 'auto', '2026-01-01', '2026-01-01')")
            conn.execute("insert into chat_turns (chat, role, body) values ('c1', 'agent', ?)",
                         ['{"events": [{"kind": "handed", "text": "x", "id": "tool", "detail": "crm"}, {"kind": "gate", "text": "open", "id": "open", "detail": ""}]}'])
        self.assertEqual([(chat["title"], chat["apps"], chat["state"]) for chat in Chats(self.desk).listed("anna")], [("Old", ["crm"], "failed")])

    def test_a_removed_chat_is_gone_with_what_was_said(self):
        kept = Chats(self.desk)
        kept.begin("c1", "anna", "auto", "Hello", [])
        self.assertEqual((kept.remove("c1", "anna"), kept.remove("c1", "anna"), kept.listed("anna")), (True, False, []))
        self.assertEqual(self.desk.rows("select * from chat_turns"), [])

    def test_only_the_chats_of_the_workspaces_agent_are_kept(self):
        self.assertEqual([Chats(self.desk).keeps(app) for app in ("efex", "kanban")], [True, False])

    def test_the_session_of_the_agent_is_remembered_for_a_chat_there_is(self):
        kept = Chats(self.desk)
        kept.remember("run-3", "claude", "s9")  # not a chat of a person: nothing is kept
        kept.begin("c1", "anna", "auto", "Hello", [])
        self.assertEqual((kept.memory("run-3"), kept.memory("c1")), (None, None))
        kept.remember("c1", "claude", "s1")
        self.assertEqual(kept.memory("c1"), ("claude", "s1"))


class TestRecorded(unittest.TestCase):
    def test_the_keeper_gets_the_answer_with_text_in_one_piece_however_it_ends(self):
        got = []
        keeper = SimpleNamespace(answered=lambda chat, events: got.append((chat, events)))
        events = [Event("agent", "claude"), Event("text", "Do"), Event("text", "ne."), Event("handed", "board", "tool", "kanban"),
                  Event("handed", "Card", "text", "kanban"), Event("handed", " 3", "text", "kanban"), Event("handed", "", "done", "kanban"), Event("done")]
        reader = recorded(keeper, "c1", iter(events))
        self.assertEqual([next(reader).kind for _ in range(4)], ["agent", "text", "text", "handed"])
        reader.close()  # whoever read has gone
        self.assertEqual([(event["kind"], event["text"]) for event in got[0][1]], [("agent", "claude"), ("text", "Done."), ("handed", "board")])
        self.assertEqual(len(list(recorded(keeper, "c1", iter(events)))), 8)
        self.assertEqual([(event["id"], event["text"]) for event in got[1][1][2:]], [("tool", "board"), ("text", "Card 3"), ("done", "")])


class TestMemory(unittest.TestCase):
    def test_a_chat_goes_on_under_its_session_after_a_new_start(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        memory, agent, processes = {}, FakeAgent(), [FakeProcess(["id t1\n", "say hello\n"]), FakeProcess(["say again\n"])]
        keeper = SimpleNamespace(memory=memory.get, remember=lambda chat, name, session: memory.update({chat: (name, session)}))

        def started():  # a host that starts: nothing is kept in its pool
            chat = AgentChat([agent], Pool(), folder, spawn=lambda *a, **k: processes.pop(0))
            chat.memory = keeper
            return chat
        self.assertEqual(list(started().stream("fake", "Hi", "c1"))[0], Event(FRESH))
        self.assertEqual(memory, {"c1": ("fake", "t1")})
        self.assertEqual(list(started().stream("auto", "Again", "c1"))[:2], [Event(AGENT, "fake"), Event(TEXT, "again")])  # not fresh, the same agent
        self.assertEqual(agent.sessions, ["", "t1"])


class TestKeptApi(DeskBase):
    def setUp(self):
        super().setUp()
        chat = SimpleNamespace(stream=lambda agent, message, chat, model: iter([Event("text", f"You said: {message}")]), end=lambda chat: True, agents=lambda: [])
        attachments = SimpleNamespace(mention=lambda chat, named: "[files] " if named else "")
        self.mount = SimpleNamespace(name="efex", chat=chat, attachments=attachments, app=SimpleNamespace(delegates=False, name="efex", title="efex", extra={}))
        self.host = SimpleNamespace(keeper=Chats(self.desk), answers=Answers(), wake=lambda mount: None, speech=SimpleNamespace(available=lambda: False))

    def ask(self, method, path, user, body=None, query=None):
        return handle(self.host, self.mount, Request(method, path, query or {}, {}, io.BytesIO(), 0, lambda: body or {}, False, user))

    def test_a_person_finds_their_chat_again_and_nobody_elses(self):
        list(self.ask("POST", "chat", "anna", {"agent": "auto", "message": "Hello", "chat": "c1", "files": ["a.pdf"]}).events)
        self.assertEqual([chat["id"] for chat in self.ask("GET", "chat/list", "anna").data["chats"]], ["c1"])
        self.assertEqual(self.ask("GET", "chat/list", "ben").data["chats"], [])
        turns = self.ask("GET", "chat/turns", "anna", query={"chat": "c1"}).data["turns"]
        self.assertEqual((turns[0], turns[1]["events"][0]["text"]), ({"role": "user", "text": "Hello", "files": ["a.pdf"]}, "You said: [files] Hello"))
        with self.assertRaisesRegex(HostError, "another account"):
            self.ask("POST", "chat", "ben", {"agent": "auto", "message": "Mine", "chat": "c1"})
        self.assertTrue(self.ask("GET", "chat/info", "anna").data["kept"])
        self.assertEqual(self.ask("POST", "chat/remove", "anna", {"chat": "c1"}).data, {"removed": True})

    def test_an_answer_goes_on_without_its_reader_and_is_read_again_from_its_beginning(self):
        go = threading.Event()

        def slow(agent, message, chat, model):
            yield Event("text", "one ")
            go.wait(5)
            yield Event("text", "two")
        self.mount.chat.stream = slow
        reader = self.ask("POST", "chat", "anna", {"agent": "auto", "message": "Count", "chat": "c1"}).events
        self.assertEqual(next(reader).text, "one ")
        reader.close()  # the page is gone
        self.assertTrue(self.ask("GET", "chat/turns", "anna", query={"chat": "c1"}).data["running"])
        self.assertTrue(self.ask("GET", "chat/list", "anna").data["chats"][0]["running"])
        with self.assertRaisesRegex(HostError, "still answering"):
            self.ask("POST", "chat", "anna", {"agent": "auto", "message": "Again", "chat": "c1"})
        with self.assertRaisesRegex(HostError, "another account"):
            self.ask("POST", "chat/join", "ben", {"chat": "c1"})
        again = self.ask("POST", "chat/join", "anna", {"chat": "c1"}).events
        self.assertEqual(next(again).text, "one ")
        go.set()
        self.assertEqual([event.text for event in again], ["two"])
        turns = self.ask("GET", "chat/turns", "anna", query={"chat": "c1"}).data
        self.assertEqual((turns["running"], turns["turns"][1]["events"][0]["text"]), (False, "one two"))
        self.assertEqual(list(self.ask("POST", "chat/join", "anna", {"chat": "c1"}).events), [])  # nothing is coming

    def test_a_chat_that_was_answered_gets_its_name_from_an_agent_and_its_pages_hear_of_it(self):
        told, asked = [], []
        self.mount.chat.aside = lambda words, first: asked.append(first) or "A greeting"
        self.host.keeper.remember = lambda chat, agent, session: None
        self.host.keeper.memory = lambda chat: ("codex", "s1")  # who answered is asked first
        self.host.changed = told.append
        reader = self.ask("POST", "chat", "anna", {"agent": "auto", "message": "Hello", "chat": "c1"}).events
        list(reader)
        for _ in range(200):  # the name comes after the answer, in its thread
            if told:
                break
            threading.Event().wait(0.01)
        self.assertEqual(([chat["title"] for chat in self.ask("GET", "chat/list", "anna").data["chats"]], told, asked), (["A greeting"], [self.mount], ["codex"]))

    def test_the_list_says_how_a_chat_stands_and_finds_by_words(self):
        go = threading.Event()

        def asking(agent, message, chat, model):
            yield Event("text", "May I?")
            yield Event("ask", "rm x", "r1", "{}")
            go.wait(5)
            yield Event("error", "It broke")
        self.mount.chat.stream = asking
        reader = self.ask("POST", "chat", "anna", {"agent": "auto", "message": "Tidy up", "chat": "c1"}).events
        self.assertEqual([next(reader).kind for _ in range(2)], ["text", "ask"])
        listed = lambda **query: [(chat["id"], chat["state"]) for chat in self.ask("GET", "chat/list", "anna", query=query).data["chats"]]  # noqa: E731
        self.assertEqual(listed(), [("c1", "waiting")])
        go.set()
        list(reader)
        self.assertEqual((listed(), listed(find="broke"), listed(find="nothing of this")), ([("c1", "failed")], [("c1", "failed")], []))

    def test_an_agent_that_works_for_another_chat_is_not_kept(self):
        list(self.ask("POST", "chat", KEYED, {"agent": "auto", "message": "task", "chat": "ask-1", "for": "c1"}).events)
        self.assertEqual(self.desk.rows("select * from chats"), [])


if __name__ == "__main__":
    unittest.main()
