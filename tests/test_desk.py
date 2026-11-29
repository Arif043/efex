"""Inbox, automations and the receiver: an event of an app becomes a turn of the root's agent, at once or
after the user's yes, and never in a chain."""
import sys
import tempfile
import time
from datetime import datetime
import unittest
from dataclasses import dataclass
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SKILL / "scripts"))

import aios  # noqa: E402,F401  (puts lib and the kits on the path)
from automations import Automation, checked, from_stored  # noqa: E402
from delegate import permitted  # noqa: E402
from desk import Desk, Inbox, Runs, StoredCursors  # noqa: E402
from hostkit import Event  # noqa: E402
from receiver import Receiver  # noqa: E402
from root import Root, RootError  # noqa: E402
from window import Window, days  # noqa: E402

TYPES = {"crm:deal.won": {"customer": "text", "deal": "text", "value": "number"}}
WON = Event("crm", 7, "deal.won", "2026-11-29T10:00:00", {"customer": "Brandt", "deal": "Contract", "value": 2400.0})


@dataclass
class Said:
    kind: str
    text: str = ""
    id: str = ""


class FakeChat:
    """The root's agent: remembers its tasks, answers each one, and can be held back."""
    def __init__(self):
        self.tasks, self.hold = [], False

    def stream(self, agent, task, chat):
        self.tasks.append(task)
        while self.hold:
            time.sleep(0.01)
        yield Said("text", f"Done: {task}")

    def end(self, chat):
        pass


class FakeMount:
    def __init__(self, chat=None):
        self.chat = chat
        self.app = type("App", (), {"title": "CRM", "event_types": {"deal.won": {"title": {"en": "Deal won", "de": "Deal gewonnen"}}}})()


class DeskBase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Root(Path(tmp.name))
        self.root.save("Agency", [])
        self.desk = Desk(self.root.folder)
        self.inbox, self.runs = Inbox(self.desk), Runs(self.desk)

    def settle(self):
        for _ in range(200):
            if not self.runs.running():
                return time.sleep(0.05)  # the run's last note is written just after it ends
            time.sleep(0.01)


class TestAutomations(unittest.TestCase):
    def test_conditions_use_the_types_the_event_declares(self):
        rule = checked("thanks", "crm:deal.won", "{customer} bought {deal}", "auto", ["value>=1000", "deal contains contr"], TYPES)
        self.assertEqual(rule.when, (("value", ">=", 1000.0), ("deal", "contains", "contr")))
        self.assertTrue(rule.matches("crm", "deal.won", WON.args))
        self.assertFalse(rule.matches("crm", "deal.won", {**WON.args, "value": 500.0}))
        self.assertFalse(rule.matches("notes", "deal.won", WON.args))
        self.assertEqual(rule.task(WON.args), "Brandt bought Contract")

    def test_what_cannot_work_is_refused_when_it_is_made(self):
        for on, prompt, when, word in (("crm:deal.gone", "x", [], "No app declares"), ("crm:deal.won", "{price}", [], "price"),
                                       ("crm:deal.won", "x", ["deal>3"], "compared"), ("crm:deal.won", "x", ["value>=many"], "not a number"),
                                       ("crm:deal.won", "x", ["nonsense"], "Condition")):
            with self.assertRaisesRegex(RootError, word):
                checked("a", on, prompt, "confirm", when, TYPES)


class TestWindow(unittest.TestCase):
    def at(self, text):
        return datetime.fromisoformat(text)

    def test_days_and_times_decide_when_an_automation_is_active(self):
        office = Window(days("mo-fr"), "08:00", "18:00")
        self.assertEqual(days("mo-fr"), (0, 1, 2, 3, 4))
        self.assertEqual(days("Fr-Mo,mi"), (0, 2, 4, 5, 6))
        for moment, holds in (("2026-11-30T08:00", True), ("2026-11-30T17:59", True), ("2026-11-30T18:00", False),
                              ("2026-11-30T07:59", False), ("2026-11-29T12:00", False)):  # the 30th is a Monday
            self.assertEqual(office.holds(self.at(moment)), holds, moment)
        self.assertTrue(Window().holds(self.at("2026-11-29T03:00")))
        self.assertEqual((office.words(), Window().words()), ("mo,tu,we,th,fr 08:00-18:00", "always"))

    def test_a_window_over_midnight_belongs_to_the_day_it_began(self):
        night = Window(days("fr"), "22:00", "06:00")
        for moment, holds in (("2026-11-27T23:00", True), ("2026-11-28T05:00", True), ("2026-11-28T23:00", False), ("2026-11-27T05:00", False)):
            self.assertEqual(night.holds(self.at(moment)), holds, moment)  # the 27th is a Friday

    def test_half_a_window_and_unknown_days_are_refused(self):
        for make in (lambda: Window((), "08:00", ""), lambda: Window((), "8", "18:00"), lambda: days("mo-xx")):
            with self.assertRaises(RootError):
                make()

    def test_outside_its_window_an_automation_starts_nothing(self):
        asleep = Automation("a", "crm:deal.won", "x", "auto", (), Window((), "00:00", "00:01") if datetime.now().strftime("%H:%M") != "00:00" else Window((), "12:00", "12:01"))
        self.assertFalse(asleep.active.holds(datetime.now()))
        self.assertEqual(from_stored(asleep.stored()), asleep)


class TestInbox(DeskBase):
    def test_an_answer_is_given_once_and_waited_for(self):
        number = self.inbox.add("permission", "crm", "May it?", "rm x")
        self.assertEqual([item["id"] for item in self.inbox.open()], [number])
        self.assertTrue(self.inbox.answer(number, Inbox.YES))
        self.assertFalse(self.inbox.answer(number, Inbox.NO))
        self.assertEqual((self.inbox.wait(number, 1), self.inbox.open()), ("yes", []))

    def test_a_question_nobody_answers_expires_and_counts_as_no(self):
        number = self.inbox.add("permission", "crm", "May it?", "rm x")
        self.assertEqual(self.inbox.wait(number, 0.05, step=0.01), "expired")
        self.assertEqual(self.inbox.get(number)["state"], "expired")

    def test_a_delegated_question_waits_in_the_inbox(self):
        import delegate
        delegate.PERMISSION_SECONDS = 0.05
        self.assertFalse(permitted(self.inbox, "crm", "rm x"))
        self.assertEqual(self.inbox.get(1)["kind"], "permission")

    def test_cursors_survive_a_new_start(self):
        StoredCursors(self.desk).set("crm", 12)
        self.assertEqual((StoredCursors(Desk(self.root.folder)).get("crm"), StoredCursors(self.desk).get("notes")), (12, 0))


class TestReceiver(DeskBase):
    def receiver(self, mode, queue=False):
        self.chat = FakeChat()
        self.root.save("Agency", [], [Automation("thanks", "crm:deal.won", "{customer} bought {deal}", mode, queue=queue).stored()])
        host = type("Host", (), {"mounts": {"": FakeMount(self.chat), "apps/crm": FakeMount()}, "changed": lambda self, mount: self.told.append(mount), "told": []})()
        return Receiver(self.root, self.desk, host)

    def test_confirm_waits_for_a_yes_and_the_user_may_change_the_task(self):
        receiver = self.receiver("confirm")
        receiver.receive(WON)
        receiver.idle()
        item = self.inbox.open()[0]
        self.assertEqual((item["kind"], item["title"], item["detail"], self.chat.tasks), ("approval", "CRM: Deal won", "Brandt bought Contract", []))
        self.inbox.answer(item["id"], Inbox.YES, {**item["payload"], "prompt": "Only say thanks"})
        receiver.idle()
        receiver.idle()  # a second look starts nothing twice
        self.settle()
        self.assertEqual(self.chat.tasks, ["Only say thanks"])
        run = self.runs.recent()[0]
        self.assertEqual((run["state"], run["answer"], run["event"]), ("done", "Done: Only say thanks", "crm:deal.won #7"))
        self.assertEqual(self.inbox.open()[0]["kind"], "notice")

    def test_a_no_starts_nothing(self):
        receiver = self.receiver("confirm")
        receiver.receive(WON)
        self.inbox.answer(self.inbox.open()[0]["id"], Inbox.NO)
        receiver.idle()
        self.assertEqual((self.chat.tasks, self.runs.recent()), ([], []))

    def test_auto_runs_at_once_and_an_event_is_taken_once(self):
        receiver = self.receiver("auto")
        receiver.receive(WON)
        receiver.receive(WON)
        self.settle()
        self.assertEqual(self.chat.tasks, ["Brandt bought Contract"])

    def test_an_event_during_a_run_starts_nothing(self):
        receiver = self.receiver("auto")
        self.chat.hold = True
        receiver.receive(WON)
        receiver.receive(Event("crm", 8, "deal.won", "", WON.args))  # caused by the run, or by anyone meanwhile
        self.chat.hold = False
        self.settle()
        self.assertEqual(len(self.chat.tasks), 1)
        self.assertEqual([row["quiet"] for row in self.desk.rows("select quiet from events order by id")], [0, 1])

    def test_an_automation_that_queues_takes_waiting_events_one_after_the_other(self):
        receiver = self.receiver("auto", queue=True)
        self.chat.hold = True
        receiver.receive(WON)
        for number, deal in ((8, "Second"), (9, "Third")):
            receiver.receive(Event("crm", number, "deal.won", "", {**WON.args, "deal": deal}))
        receiver.idle()  # the agent still works: nothing more starts
        self.assertEqual([row["quiet"] for row in self.desk.rows("select quiet from events order by id")], [0, 2, 2])
        self.chat.hold = False
        self.settle()
        receiver.idle()
        receiver.idle()  # the second look finds the agent at work again
        self.settle()
        self.assertEqual(self.chat.tasks, ["Brandt bought Contract", "Brandt bought Second"])
        receiver.idle()
        self.settle()
        self.assertEqual(self.chat.tasks[-1], "Brandt bought Third")
        self.assertEqual([row["quiet"] for row in self.desk.rows("select quiet from events order by id")], [0, 3, 3])

    def test_approved_tasks_start_one_after_the_other(self):
        receiver = self.receiver("confirm")
        receiver.receive(WON)
        receiver.receive(Event("crm", 8, "deal.won", "", {**WON.args, "deal": "Second"}))
        for item in self.inbox.open():
            self.inbox.answer(item["id"], Inbox.YES)
        self.chat.hold = True
        receiver.idle()
        receiver.idle()
        self.assertEqual(len(self.runs.recent()), 1)
        self.chat.hold = False
        self.settle()
        receiver.idle()
        self.settle()
        self.assertEqual(len(self.chat.tasks), 2)


if __name__ == "__main__":
    unittest.main()
