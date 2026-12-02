"""The record: what the host saw of the apps is kept, shown newest first, and only an administrator reads it."""
import io
import json
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace

from test_desk import DeskBase

import record
import record_commands
from host import HostError, load
from host.api import handle
from host.core import Request
from receiver import Receiver
from record import Record


class TestRecord(DeskBase):
    def test_entries_are_kept_newest_first_and_chosen_by_app_and_weight(self):
        kept = Record(self.desk)
        for app, level, text in (("kanban", "info", "began"), ("crm", "warning", "odd event"), ("kanban", "error", "broke")):
            kept.add(app, level, "run", text)
        self.assertEqual([entry["text"] for entry in kept.recent()], ["broke", "odd event", "began"])
        self.assertEqual([entry["text"] for entry in kept.recent(level="warning")], ["broke", "odd event"])
        self.assertEqual([entry["text"] for entry in kept.recent(app="kanban", level="error")], ["broke"])
        self.assertEqual(kept.recent(limit=1)[0]["source"], "run")

    def test_what_is_old_falls_out(self):
        kept, record.KEEP = Record(self.desk), 3
        self.addCleanup(setattr, record, "KEEP", 5000)
        for number in range(5):
            kept.add("kanban", "info", "run", str(number))
        self.assertEqual([entry["text"] for entry in kept.recent()], ["4", "3", "2"])

    def test_an_entry_that_comes_again_is_counted_instead_of_kept_again(self):
        kept = Record(self.desk)
        for text in ("no store", "no store", "began", "no store"):
            kept.add("post", "error", "events", text)
        kept.add("crm", "error", "events", "no store")
        again = next(entry for entry in kept.recent(app="post") if entry["text"] == "no store")
        self.assertEqual((len(kept.recent()), again["count"]), (3, 3))
        self.desk.run("update log set time = '2020-01-01T00:00:00'")  # long ago: the same text is a new entry
        kept.add("post", "error", "events", "no store")
        self.assertEqual([entry["count"] for entry in kept.recent(app="post")], [1, 1, 3])

    def test_a_record_of_before_entries_were_counted_is_gathered(self):
        with self.desk.db() as conn:
            conn.executescript("drop table log; create table log (id integer primary key autoincrement, time text not null, "
                               "app text not null, level text not null, source text not null, text text not null);")
            for minute in range(4):
                conn.execute("insert into log (time, app, level, source, text) values (?, 'post', 'error', 'events', ?)",
                             (f"2026-12-02T00:0{minute}:00", "began" if minute == 1 else "no store"))
        found = {entry["text"]: (entry["count"], entry["first"], entry["time"]) for entry in Record(self.desk).recent()}
        self.assertEqual(found, {"no store": (3, "2026-12-02T00:00:00", "2026-12-02T00:03:00"), "began": (1, "2026-12-02T00:01:00", "2026-12-02T00:01:00")})

    def test_what_the_host_notes_goes_into_the_record_and_only_what_needs_a_look_is_told(self):
        told = []
        host = SimpleNamespace(mounts={"": "root"}, changed=told.append)
        receiver = Receiver(self.root, self.desk, host)
        receiver.noted("kanban", "info", "worker", "listening")
        receiver.noted("kanban", "error", "onTick", "not JSON")
        self.assertEqual(([entry["level"] for entry in Record(self.desk).recent()], told), (["error", "info"], ["root"]))

    def test_the_command_prints_the_record_oldest_first(self):
        Record(self.desk).add("kanban", "error", "onTick", "not JSON")
        with redirect_stdout(io.StringIO()) as out:
            record_commands.log(self.root, SimpleNamespace(last=50, app="", level=""))
        self.assertIn("[error] kanban onTick: not JSON", out.getvalue())
        self.assertEqual(record_commands.view(self.root)["entries"][0]["text"], "not JSON")

    def test_only_an_administrator_reads_the_record_in_the_dashboard(self):
        from test_aios import HOME
        app = load(HOME)
        self.assertTrue(next(route for route in app.routes if route.pattern == "log").admin)
        mount = SimpleNamespace(app=app, cli=SimpleNamespace(json=lambda args: {"entries": []}))
        asked = lambda admin: Request("GET", "log", {}, {}, io.BytesIO(), 0, dict, admin)  # noqa: E731
        self.assertEqual(json.loads(json.dumps(handle(None, mount, asked(True)).data)), {"entries": []})
        with self.assertRaisesRegex(HostError, "administrator"):
            handle(None, mount, asked(False))


if __name__ == "__main__":
    unittest.main()
