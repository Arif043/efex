"""The calls of the workspace's agent: when one rings, what becomes of it, and that what was said is never lost."""
import io
import threading
import unittest
from contextlib import redirect_stdout
from datetime import datetime
from types import SimpleNamespace

from test_desk import DeskBase

import call_commands  # noqa: E402
from calls import Calls, Hours, hours_of  # noqa: E402
from root import RootError  # noqa: E402
from watch import Watch, seen  # noqa: E402
from window import Window  # noqa: E402

NOON, NIGHT = datetime(2026, 11, 30, 12, 0), datetime(2026, 11, 30, 23, 30)


class TestCalls(DeskBase):
    def setUp(self):
        super().setUp()
        self.root.save("Agency", [])
        self.calls = Calls(self.desk)

    def call(self, moment=NOON, wait=0.2, reason="Offer expires", text="Brandt has not answered."):
        out = io.StringIO()
        with redirect_stdout(out):
            call_commands.call(self.root, SimpleNamespace(reason=reason, text=text, wait=wait), lambda: moment)
        return out.getvalue().strip()

    def answered(self, decision):
        """Answers the call as soon as it rings, as the dashboard does."""
        def answer():
            while not self.calls.ringing():
                pass
            call_commands.call_answer(self.root, SimpleNamespace(number=self.calls.ringing()["id"], decision=decision))
        with redirect_stdout(io.StringIO()):
            thread = threading.Thread(target=answer)
            thread.start()
            said = self.call(wait=5)
            thread.join()
        return said

    def test_a_taken_call_leaves_nothing_in_the_inbox(self):
        self.assertIn("Taken.", self.answered("take"))
        self.assertEqual((self.calls.recent()[0]["state"], self.inbox.open()), ("taken", []))

    def test_a_declined_call_waits_in_the_inbox(self):
        self.assertIn("Declined.", self.answered("decline"))
        item = self.inbox.open()[0]
        self.assertEqual((item["kind"], item["title"], item["detail"]), ("notice", "Declined call: Offer expires", "Brandt has not answered."))

    def test_a_call_nobody_takes_is_missed_and_rings_no_more(self):
        self.assertTrue(self.call().startswith("Nobody took the call."))
        self.assertEqual((self.calls.recent()[0]["state"], self.calls.ringing(), self.inbox.open()[0]["title"]), ("missed", None, "Missed call: Offer expires"))
        with self.assertRaises(RootError):
            call_commands.call_answer(self.root, SimpleNamespace(number=1, decision="take"))

    def test_in_the_quiet_hours_nothing_rings(self):
        self.root.keep("calls", Hours(True, Window((), "22:00", "07:00")).stored())
        self.assertTrue(self.call(NIGHT).startswith("Not rung"))
        self.assertEqual((self.calls.recent(), self.inbox.open()[0]["title"]), ([], "Call in the quiet hours: Offer expires"))
        self.assertTrue(self.call(NOON).startswith("Nobody took"))  # by day it rings

    def test_calls_switched_off_never_ring(self):
        self.root.keep("calls", Hours(False).stored())
        self.assertTrue(self.call().startswith("Not rung"))

    def test_a_call_needs_a_short_reason_and_words(self):
        for reason, text in (("", "x"), ("x", " "), ("x" * 81, "x")):
            with self.assertRaises(RootError):
                self.call(reason=reason, text=text)

    def test_the_setting_is_kept_beside_the_apps(self):
        options = dict(ring=None, quiet_from="", quiet_to="", no_quiet=False, last=5)
        with redirect_stdout(io.StringIO()) as out:
            call_commands.calls(self.root, SimpleNamespace(**{**options, "quiet_from": "22:00", "quiet_to": "07:00"}))
            call_commands.calls(self.root, SimpleNamespace(**{**options, "ring": "off"}))
        self.root.save("Agency renamed", [])  # what else is written to the root keeps it
        self.assertEqual(hours_of(self.root.setting("calls")), Hours(False, Window((), "22:00", "07:00")))
        self.assertIn("calls do not ring", out.getvalue())
        with self.assertRaises(RootError):
            call_commands.calls(self.root, SimpleNamespace(**{**options, "quiet_from": "22:00"}))

    def test_the_dashboard_sees_the_call_that_rings(self):
        number = self.calls.ring("Offer expires", "Brandt has not answered.")
        view = call_commands.view(self.root)
        self.assertEqual((view["call"]["id"], view["call"]["reason"], view["hours"]["on"]), (number, "Offer expires", True))

    def test_the_pages_are_told_when_a_call_rings_or_stops_and_when_the_inbox_grows(self):
        told = []
        watch = Watch(lambda: seen(self.desk), lambda: told.append(1))
        watch.glance()  # nothing new: nothing to tell
        number = self.calls.ring("Offer expires", "Brandt has not answered.")
        watch.glance()
        watch.glance()
        self.calls.answer(number, Calls.DECLINED)
        watch.glance()
        self.inbox.add("notice", "call", "Declined call", "Brandt has not answered.")
        watch.glance()
        self.assertEqual(len(told), 3)


if __name__ == "__main__":
    unittest.main()
