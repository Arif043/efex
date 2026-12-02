"""Automations that start by the clock: at times of the day or every so often, never twice, never made up for."""
import json
from datetime import datetime

from test_aios import AiosBase
from test_desk import DeskBase

from automations import Automation, checked
from root import RootError
from schedule import Clock, Schedule, parsed
from window import Window

MONDAY = datetime(2026, 12, 7, 8, 0, 30)  # a Monday, half a minute past eight


class TestSchedule(DeskBase):
    def test_a_time_of_the_day_is_due_once_and_only_shortly_after_it(self):
        daily = Schedule(("08:00", "13:00"))
        eight = MONDAY.replace(second=0)
        self.assertEqual(daily.slot(None, MONDAY), eight)
        self.assertEqual((daily.slot(eight, MONDAY), daily.slot(None, MONDAY.replace(hour=7, minute=59))), (None, None))
        self.assertIsNone(daily.slot(None, MONDAY.replace(hour=11)))  # aios did not run at eight: not made up for
        self.assertEqual(daily.slot(eight, MONDAY.replace(hour=13, minute=2)), MONDAY.replace(hour=13, minute=0, second=0))

    def test_a_distance_counts_from_the_last_start(self):
        often = Schedule(every=30)
        self.assertEqual((often.slot(None, MONDAY), often.slot(MONDAY.replace(minute=0), MONDAY.replace(minute=29))), (None, None))
        self.assertEqual(often.slot(MONDAY.replace(hour=2), MONDAY), MONDAY)  # after a long pause: once, now

    def test_a_schedule_is_times_or_a_distance_within_reason(self):
        self.assertEqual((parsed("13:00, 08:00", ""), parsed("", "2h"), parsed("", "")), (Schedule(("08:00", "13:00")), Schedule(every=120), None))
        for at, every in (("8 o'clock", ""), ("08:00", "30m"), ("", "1m"), ("", "soon"), ("", "3d")):
            with self.assertRaises(RootError):
                parsed(at, every)

    def test_the_clock_starts_each_due_automation_once_also_after_a_new_start(self):
        morning = Automation("morning", "schedule", "Plan {date}", at=Schedule(("08:00",)), active=Window((0, 1, 2, 3, 4)))
        often = Automation("often", "schedule", "Look", at=Schedule(every=30))
        by_event = Automation("thanks", "crm:deal.won", "Thank")
        self.assertEqual([auto.name for auto, _ in Clock(self.desk).due([morning, often, by_event], MONDAY)], ["morning"])
        self.assertEqual(Clock(self.desk).due([morning, often, by_event], MONDAY), [])  # another host, the same minute
        later = MONDAY.replace(minute=31)
        self.assertEqual([(auto.name, moment) for auto, moment in Clock(self.desk).due([morning, often], later)], [("often", later)])
        self.assertEqual(Clock(self.desk).due([morning], MONDAY.replace(day=12)), [])  # a Saturday: not one of its days

    def test_a_scheduled_automation_has_no_event_to_ask_or_fill_from(self):
        made = checked("morning", "", "Plan {date} at {time}", "auto", [], {}, at=Schedule(("08:00",)))
        self.assertEqual((made.on, made.task({"date": "2026-12-07", "time": "08:00"})), ("schedule", "Plan 2026-12-07 at 08:00"))
        for prompt, conditions, active in (("Plan {customer}", [], Window()), ("Plan", ["value>=1"], Window()), ("Plan", [], Window((), "08:00", "18:00"))):
            with self.assertRaises(RootError):
                checked("morning", "", prompt, "auto", conditions, {}, active, at=Schedule(("08:00",)))
        checked("often", "", "Look", "auto", [], {}, Window((), "08:00", "18:00"), at=Schedule(every=30))  # a distance may have its hours


class TestScheduleCommand(AiosBase):
    def test_an_automation_starts_on_an_event_or_by_the_clock(self):
        self.run_cli("init")
        self.assertEqual(self.run_cli("automation-add", "--at", "08:00", "--days", "mo-fr", "--prompt", "Plan the day {date}", "--mode", "auto")[0], 0)
        self.assertEqual(self.run_cli("automation-add", "--name", "look", "--every", "2h", "--prompt", "Look")[0], 0)
        stored = json.loads((self.root / "aios.json").read_text())["automations"]
        self.assertEqual([(entry["name"], entry["on"], entry["at"]) for entry in stored],
                         [("schedule", "schedule", {"times": ["08:00"], "every": 0}), ("look", "schedule", {"times": [], "every": 120})])
        self.assertIn("- schedule: at 08:00 [auto, active mo,tu,we,th,fr]", self.run_cli("automations")[1])
        for wrong in (["--prompt", "Nothing starts it"], ["--on", "crm:deal.won", "--at", "08:00", "--prompt", "Both"]):
            code, _, err = self.run_cli("automation-add", *wrong)
            self.assertEqual((code, "one of them" in err), (2, True))
