"""The one subscriber of the root's host: what an event of an app starts, and what it does not."""
import unittest

from test_desk import WON, DeskBase, FakeChat, FakeMount, Said

from automations import Automation  # noqa: E402
from desk import Inbox  # noqa: E402
from host import Event  # noqa: E402
from receiver import Receiver  # noqa: E402
from chats import Chats  # noqa: E402


class TestReceiver(DeskBase):
    def receiver(self, mode, queue=False, **more):
        self.chat = FakeChat()
        self.root.save("Agency", [], [Automation("thanks", "{customer} bought {deal}", ("crm:deal.won",), mode=mode, queue=queue, **more).stored()])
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
        self.assertEqual(self.inbox.open(), [])  # what it answered stands with the run, not in the inbox

    def test_what_an_app_had_its_own_agent_do_is_kept_with_the_runs_and_counts_for_nothing(self):
        receiver = self.receiver("auto")
        receiver.ran("kanban", {"id": "card-3", "agent": "kanban-worker", "prompt": "Write the offer."}, "done", "Written.")
        kept = self.runs.recent(1)[0]
        self.assertEqual((kept["automation"], kept["event"], kept["state"], kept["answer"]), ("kanban:kanban-worker", "card-3", "done", "Written."))
        self.assertEqual((self.runs.since("2000-01-01"), self.runs.running()), (0, 0))

    def test_a_no_starts_nothing(self):
        receiver = self.receiver("confirm")
        receiver.receive(WON)
        self.inbox.answer(self.inbox.open()[0]["id"], Inbox.NO)
        receiver.idle()
        self.assertEqual((self.chat.tasks, self.runs.recent()), ([], []))

    def test_a_scheduled_automation_starts_at_its_time_and_waits_while_the_agent_works(self):
        receiver = self.receiver("auto", cron=("*/30 * * * *",))
        self.desk.run("insert into schedules values ('thanks', '2020-01-01T00:00:00')")  # long ago: it is due
        self.chat.hold = True
        receiver.receive(WON)  # the agent is at work
        receiver.idle()
        receiver.idle()
        self.assertEqual((len(self.chat.tasks), [item["state"] for item in self.desk.rows("select state from items")]), (1, ["yes"]))
        self.chat.hold = False
        self.settle()
        receiver.idle()
        self.settle()
        self.assertEqual(self.chat.tasks[1:], ["{customer} bought {deal}"])  # its time came once, and it started afterwards

    def test_a_scheduled_automation_that_asks_waits_for_the_users_yes(self):
        receiver = self.receiver("confirm", cron=("*/30 * * * *",))
        self.desk.run("insert into schedules values ('thanks', '2020-01-01T00:00:00')")
        receiver.idle()
        self.assertEqual(([item["payload"]["on"] for item in self.inbox.open()], self.chat.tasks), (["schedule"], []))

    def test_an_automation_is_done_by_the_agent_and_model_it_names(self):
        receiver = self.receiver("auto", agent="codex", model="gpt-6")
        receiver.receive(WON)
        self.settle()
        self.assertEqual(self.chat.by, [("codex", "gpt-6")])

    def test_a_run_is_kept_as_a_chat_every_account_may_open_and_go_on_with(self):
        receiver, kept = self.receiver("auto"), Chats(self.desk)
        receiver._host.keeper, receiver._host.mounts[""].name = kept, "aios"
        receiver.receive(WON)
        self.settle()
        turns = kept.turns("run-1", "anna")["turns"]
        self.assertEqual([(turn["role"], turn.get("text") or turn["events"][0]["text"]) for turn in turns],
                         [("user", "Brandt bought Contract"), ("agent", "Done: Brandt bought Contract")])
        kept.begin("run-1", "ben", "auto", "And now?", [])  # nobody's own: the next account goes on with it
        self.assertEqual((kept.listed("anna"), kept.listed("ben")), ([], []))  # found with the automation, not among one's chats

    def test_a_run_tells_the_agent_what_it_is_so_the_task_is_done_and_not_arranged(self):
        receiver = self.receiver("auto", title="Calling")
        receiver.receive(WON)
        self.settle()
        (told,) = self.chat.told
        self.assertTrue(told.startswith('[This is a run of the automation "Calling", started by the event crm:deal.won.'))
        self.assertTrue(told.endswith("]\n\nBrandt bought Contract"))
        self.assertEqual(Chats(self.desk).listed("anna"), [])
        from runner import framed
        self.assertIn("started by its schedule.", framed("Morning", "schedule", "Plan"))
        self.assertIn("started by a person, by hand.", framed("Morning", "manual", "Plan"))

    def test_only_a_run_that_failed_is_put_into_the_inbox(self):
        receiver = self.receiver("auto", title="Thanks")
        self.chat.stream = lambda *asked: iter([Said("text", "Half"), Said("error", "No agent is signed in")])
        receiver.receive(WON)
        self.settle()
        notice, run = self.inbox.open()[0], self.runs.recent()[0]
        self.assertEqual((notice["kind"], notice["title"], run["state"]), ("notice", "Thanks: failed", "failed"))
        self.assertIn("No agent is signed in", run["answer"])

    def test_a_run_whose_task_does_not_say_enough_does_nothing_and_is_put_into_the_inbox(self):
        receiver = self.receiver("auto", title="Thanks")
        receiver.receive(WON)
        self.settle()
        self.assertIn('"Done:" and what you did, or "Not done:"', self.chat.told[0])
        self.assertEqual((self.inbox.open(), self.runs.recent()[0]["state"]), ([], "done"))  # the fake ends in "Done:"
        self.chat.stream = lambda *asked: iter([Said("text", "The task names crm and kanban but no order.\nNot done: which first?")])
        receiver.receive(Event("crm", 8, "deal.won", "2026-11-29T11:00:00", WON.args))
        self.settle()
        notice, run = self.inbox.open()[0], self.runs.recent()[0]
        self.assertEqual((notice["kind"], notice["title"], run["state"]), ("notice", "Thanks: held", "held"))
        self.assertIn("Not done: which first?", notice["detail"])
        from runner import held
        self.assertEqual([held(answer) for answer in ("I did not create the card.", "**Done:** card 3", "Done: wrote it\nNot done: the mail", "Not done: x\nDone: fixed")],
                         [True, False, True, False])  # no line of how it ended is not done; the last one counts

    def test_a_paused_automation_starts_nothing_by_an_event_or_by_the_clock(self):
        receiver = self.receiver("auto", cron=("*/30 * * * *",), paused=True)
        self.desk.run("insert into schedules values ('thanks', '2020-01-01T00:00:00')")
        receiver.receive(WON)
        receiver.idle()
        self.assertEqual((self.chat.tasks, self.runs.recent(), self.desk.rows("select * from items")), ([], [], []))

    def test_times_that_were_missed_are_told_with_the_one_that_is_made_up_for(self):
        receiver = self.receiver("confirm", cron=("*/30 * * * *",))
        self.desk.run("insert into schedules values ('thanks', '2020-01-01T00:00:00')")
        receiver.idle()
        skipped = self.runs.of("thanks")[0]
        self.assertEqual((skipped["state"], "were missed" in skipped["answer"], self.runs.since("2000-01-01")), ("skipped", True, 0))
        self.assertEqual(len(self.inbox.open()), 1)  # the last one waits for the user's yes

    def test_auto_runs_at_once_and_an_event_is_taken_once(self):
        receiver = self.receiver("auto")
        receiver.receive(WON)
        receiver.receive(WON)
        self.settle()
        self.assertEqual((self.chat.tasks, self.chat.by), (["Brandt bought Contract"], [("auto", "")]))

    def test_an_event_during_a_run_starts_nothing(self):
        receiver = self.receiver("auto")
        self.chat.hold = True
        receiver.receive(WON)
        receiver.receive(Event("crm", 8, "deal.won", "", WON.args))  # caused by the run, or by anyone meanwhile
        self.chat.hold = False
        self.settle()
        self.assertEqual(len(self.chat.tasks), 1)
        self.assertEqual([row["quiet"] for row in self.desk.rows("select quiet from events order by id")], [0, 1])
        (missed,) = self.desk.rows("select app, level, text from log where level = 'warning'")  # the record says what was lost
        self.assertEqual((missed["app"], "'thanks' did not start on deal.won" in missed["text"]), ("crm", True))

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
        self.chat.hold = True
        receiver.idle()
        receiver.idle()  # the second look finds the agent at work again
        self.chat.hold = False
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
