"""The one subscriber of the root's host: what an event of an app starts, and what it does not."""
import unittest

from test_desk import WON, DeskBase, FakeChat, FakeMount

from automations import Automation  # noqa: E402
from desk import Inbox  # noqa: E402
from host import Event  # noqa: E402
from receiver import Receiver  # noqa: E402
from schedule import Schedule  # noqa: E402


class TestReceiver(DeskBase):
    def receiver(self, mode, queue=False, **more):
        self.chat = FakeChat()
        self.root.save("Agency", [], [Automation("thanks", "crm:deal.won", "{customer} bought {deal}", mode, queue=queue, **more).stored()])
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
        receiver = self.receiver("auto", at=Schedule(every=30))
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
        receiver = self.receiver("confirm", at=Schedule(every=30))
        self.desk.run("insert into schedules values ('thanks', '2020-01-01T00:00:00')")
        receiver.idle()
        self.assertEqual(([item["payload"]["on"] for item in self.inbox.open()], self.chat.tasks), (["schedule"], []))

    def test_an_automation_is_done_by_the_agent_and_model_it_names(self):
        receiver = self.receiver("auto", agent="codex", model="gpt-6")
        receiver.receive(WON)
        self.settle()
        self.assertEqual(self.chat.by, [("codex", "gpt-6")])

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
