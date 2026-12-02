"""Automations that start by the clock: a cron expression, never twice, and what was missed made up for once."""
import json
from dataclasses import replace
from datetime import datetime

from test_aios import AiosBase
from test_desk import DeskBase

from automations import Automation, from_stored
from plan import at_times, distance, spaced
from root import RootError
from schedule import Clock, Cron
from window import Window

MONDAY = datetime(2026, 12, 7, 8, 0, 30)  # a Monday, half a minute past eight


class TestCron(DeskBase):
    def test_an_expression_says_at_which_minutes_it_starts(self):
        office, often, either = Cron("0  9 * * 1-5"), Cron("*/15 8-17 * * *"), Cron("0 0 1 * 1")
        self.assertEqual(office.text, "0 9 * * 1-5")
        for moment, holds in ((MONDAY.replace(hour=9, minute=0), True), (MONDAY.replace(hour=9, minute=1), False), (MONDAY.replace(day=12, hour=9, minute=0), False)):
            self.assertEqual(office.holds(moment), holds, moment)  # the 12th is a Saturday
        self.assertEqual([often.holds(MONDAY.replace(hour=hour, minute=45)) for hour in (7, 8, 17, 18)], [False, True, True, False])
        # a day of the month and a day of the week: either one is enough
        self.assertEqual([either.holds(datetime(2026, 12, day, 0, 0)) for day in (1, 7, 8)], [True, True, False])
        self.assertTrue(Cron("30 6 * * 0").holds(datetime(2026, 12, 6, 6, 30)))  # Sunday is 0

    def test_what_is_no_schedule_or_starts_too_often_is_refused(self):
        for text in ("0 9 * *", "61 * * * *", "*/2 * * * *", "0 9 * * mon", "0,3 * * * *", "0 9 * * 7", "5-1 * * * *"):
            with self.assertRaises(RootError, msg=text):
                Cron(text)

    def test_times_of_the_day_and_distances_are_said_as_expressions(self):
        self.assertEqual(at_times(["13:00", "08:05"], (0, 1, 2, 3, 4)), ["5 8 * * 1,2,3,4,5", "0 13 * * 1,2,3,4,5"])
        self.assertEqual((spaced(30), spaced(45), spaced(120, Window((6,), "08:00", "18:00")), spaced(60, Window((), "22:00", "06:00"))),
                         ("*/30 * * * *", "*/30 * * * *", "0 8-17/2 * * 0", "0 22-23,0-5 * * *"))
        self.assertEqual((distance("2h"), distance("30 min")), (120, 30))
        for wrong in (lambda: distance("soon"), lambda: at_times(["8 o'clock"])):
            with self.assertRaises(RootError):
                wrong()

    def test_an_automation_kept_in_the_old_way_is_read_as_it_was_meant(self):
        old = {"name": "morning", "on": "schedule", "prompt": "Plan", "mode": "auto", "active": {"days": [0, 4], "from": "", "to": ""}, "at": {"times": ["08:00"], "every": 0}}
        by_event = {"name": "thanks", "on": "crm:deal.won", "prompt": "Thank", "active": {"days": [0], "from": "", "to": ""}}
        self.assertEqual((from_stored(old).on, from_stored(old).cron, from_stored(old).active), ((), ("0 8 * * 1,5",), Window()))
        self.assertEqual((from_stored(by_event).on, from_stored(by_event).cron, from_stored(by_event).active), (("crm:deal.won",), (), Window((0,))))
        self.assertEqual(from_stored(from_stored(old).stored()), from_stored(old))

    def test_the_clock_starts_each_due_automation_once_also_after_a_new_start(self):
        morning, by_event = Automation("morning", "Plan {date}", cron=("0 8 * * 1-5", "0 13 * * *")), Automation("thanks", "Thank", ("crm:deal.won",))
        self.assertEqual(Clock(self.desk).due([morning, by_event], MONDAY.replace(hour=7, minute=58)), [])  # a new one counts from now
        self.assertEqual(Clock(self.desk).due([morning, by_event], MONDAY), [(morning, MONDAY.replace(second=0), 0)])
        self.assertEqual(Clock(self.desk).due([morning, by_event], MONDAY), [])  # another host, the same minute
        self.assertEqual(Clock(self.desk).due([morning], MONDAY.replace(hour=13, minute=2)), [(morning, MONDAY.replace(hour=13, minute=0, second=0), 0)])

    def test_what_was_missed_is_made_up_for_once_and_a_paused_one_has_nothing_to_make_up(self):
        morning, clock = Automation("morning", "Plan", cron=("0 8 * * *",)), Clock(self.desk)
        clock.due([morning], MONDAY)
        thursday = MONDAY.replace(day=10, hour=12)
        self.assertEqual(clock.due([morning], thursday), [(morning, thursday.replace(hour=8, second=0), 2)])  # Tuesday and Wednesday are gone
        self.assertEqual(clock.due([replace(morning, paused=True)], thursday.replace(day=12)), [])
        self.assertEqual(clock.due([morning], thursday.replace(day=12, minute=1)), [])
        clock.forget("morning")
        self.assertEqual(clock.due([morning], thursday.replace(day=20)), [])  # changed or made anew: its times count from now


class TestScheduleCommand(AiosBase):
    def test_an_automation_starts_by_events_by_the_clock_or_by_hand(self):
        self.run_cli("init")
        self.assertEqual(self.run_cli("automation-add", "--title", "Morning plan", "--at", "08:00", "--days", "mo-fr", "--prompt", "Plan the day {date}", "--mode", "auto")[0], 0)
        self.assertEqual(self.run_cli("automation-add", "--name", "look", "--every", "2h", "--cron", "30 6 * * 0; 0 12 1 * *", "--prompt", "Look")[0], 0)
        self.assertEqual(self.run_cli("automation-add", "--name", "by-hand", "--prompt", "Tidy up", "--paused")[0], 0)
        stored = json.loads((self.root / "aios.json").read_text())["automations"]
        self.assertEqual([(entry["name"], entry["title"], entry["on"], entry["cron"], entry["paused"]) for entry in stored],
                         [("morning-plan", "Morning plan", [], ["0 8 * * 1,2,3,4,5"], False),
                          ("look", "", [], ["30 6 * * 0", "0 12 1 * *", "0 */2 * * *"], False), ("by-hand", "", [], [], True)])
        listed = self.run_cli("automations")[1]
        self.assertIn("- morning-plan (Morning plan): at 0 8 * * 1,2,3,4,5 [auto, active always]", listed)
        self.assertIn("- by-hand: by hand only [confirm, paused, active always]", listed)
        for wrong, word in ((["--cron", "every day", "--prompt", "x"], "five fields"), (["--when", "value>=1", "--prompt", "x"], "needs an event"),
                            (["--prompt", "Plan {customer}"], "customer")):
            code, _, err = self.run_cli("automation-add", *wrong)
            self.assertEqual((code, word in err), (2, True), err)

    def test_an_automation_is_paused_resumed_and_started_by_hand(self):
        self.run_cli("init")
        self.run_cli("automation-add", "--name", "tidy", "--title", "Tidy", "--prompt", "Tidy up on {date}")
        self.assertIn("paused", self.run_cli("automation-pause", "tidy")[1])
        self.assertTrue(json.loads((self.root / "aios.json").read_text())["automations"][0]["paused"])
        self.run_cli("automation-resume", "tidy")
        self.assertFalse(json.loads((self.root / "aios.json").read_text())["automations"][0]["paused"])
        self.assertEqual(self.run_cli("automation-run", "tidy")[0], 0)
        item = json.loads(self.run_cli("view", "inbox")[1])
        self.assertEqual(item["items"], [])  # approved already: it waits for the agent, not for the user
        self.assertEqual((self.run_cli("automation-run", "nothing")[0], self.run_cli("automation-pause", "nothing")[0]), (2, 2))

    def test_a_run_changes_no_automation_not_even_its_own(self):
        import os
        from unittest import mock
        self.run_cli("init")
        self.run_cli("automation-add", "--name", "calling", "--prompt", "Call me when a customer is added")
        before = (self.root / "aios.json").read_text()
        with mock.patch.dict(os.environ, {"HOST_CHAT": "run-5"}):  # a command of the agent in a run
            for command in (["automation-add", "--name", "calling", "--prompt", "Something else"], ["automation-remove", "calling"],
                            ["automation-pause", "calling"], ["automation-resume", "calling"], ["automation-run", "calling"]):
                code, _, err = self.run_cli(*command)
                self.assertEqual((code, "changes no automation" in err), (2, True), command)
            self.assertEqual(self.run_cli("automations")[0], 0)  # looking is allowed
        self.assertEqual((self.root / "aios.json").read_text(), before)
        with mock.patch.dict(os.environ, {"HOST_CHAT": "c-1"}):  # in a chat a person asked for it
            self.assertEqual(self.run_cli("automation-pause", "calling")[0], 0)
