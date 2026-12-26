"""Backups by themselves: when one is made, what stays, and the copy in another place."""
import json
import shutil
from datetime import datetime
from pathlib import Path
from unittest import mock

from test_backups import AT, BackupBase

import backup_commands  # noqa: E402
import backup_plan  # noqa: E402
from backup_plan import Keeper, Plan, plan_of  # noqa: E402
from backups import FOLDER, Backups  # noqa: E402
from desk import Desk, Inbox  # noqa: E402
from root import Root, RootError  # noqa: E402


class TestBackupPlan(BackupBase):
    def keeper(self, **plan):
        self.held.keep(backup_plan.SETTING, {"every": "day", **plan})
        self.desk = Desk(self.root)
        return Keeper(self.held, self.desk)

    def ids(self, at=None):
        return [made["id"] for made in (Backups(at) if at else backup_commands.store(self.held)).all()]

    def elsewhere(self):
        disk = self.root.parent / "disk"
        disk.mkdir(exist_ok=True)
        return disk, backup_plan.place_of(self.held, Plan(to=str(disk)))

    def test_nothing_is_made_until_a_person_says_so_and_then_once_a_day(self):
        self.assertEqual(plan_of(self.held), Plan())
        off = Keeper(self.held, Desk(self.root))
        self.assertIsNone(off.look(datetime(2026, 12, 7, 3, 0)))
        keeper = self.keeper()
        self.assertIsNone(keeper.look(datetime(2026, 12, 7, 2, 59)))  # new: it counts from now
        keeper.look(datetime(2026, 12, 7, 3, 0)).join()
        self.assertIsNone(keeper.look(datetime(2026, 12, 7, 3, 0)))
        self.assertEqual([made["auto"] for made in backup_commands.store(self.held).all()], [True])
        keeper.look(datetime(2026, 12, 9, 12, 0)).join()  # the computer was off for two nights: made up for once
        self.assertEqual(len(self.ids()), 2)
        self.assertEqual(Inbox(self.desk).open(), [])

    def test_every_week_is_on_sunday(self):
        self.assertEqual((Plan("week", "04:30").cron, Plan("day").cron, Plan().cron), (("30 4 * * 0",), ("0 3 * * *",), ()))

    def test_only_what_was_made_by_itself_makes_room_and_the_last_whole_one_stays(self):
        by_hand = backup_commands.make(self.held, now=AT)["id"]
        good = backup_commands.make(self.held, now=AT.replace(day=23), auto=True)["id"]
        self.data.write_text("broken")
        bad = [backup_commands.make(self.held, now=AT.replace(day=day), auto=True)["id"] for day in (24, 25, 26)]
        self.assertEqual(backup_plan.thinned(backup_commands.store(self.held), 2), [bad[0]])
        self.assertEqual(self.ids(), [bad[2], bad[1], good, by_hand])

    def test_a_second_copy_lies_elsewhere_and_what_was_missed_follows(self):
        disk, there = self.elsewhere()
        first = backup_commands.make(self.held, now=AT)["id"]
        keeper = self.keeper(to=str(disk))
        keeper.make()
        self.assertEqual(self.ids(there), self.ids())
        self.assertEqual((there / first / "notes" / "data.txt").read_text(), self.data.read_text())
        self.assertEqual(backup_plan.view(self.held)["missing"], 0)

    def test_a_disk_that_is_away_is_said_once_and_its_place_is_not_made(self):
        disk, there = self.elsewhere()
        keeper = self.keeper(to=str(disk))
        disk.rmdir()
        keeper.make()
        keeper.make()
        self.assertFalse(disk.exists())
        self.assertEqual(len(self.ids()), 2)  # the backup here is made all the same
        waiting = Inbox(self.desk).open()
        self.assertEqual([item["title"] for item in waiting], ["The backup was not copied to the other place"])
        self.assertIn("plugged in", waiting[0]["detail"])
        self.assertEqual((backup_plan.view(self.held)["reached"], backup_plan.view(self.held)["missing"]), (False, 2))
        disk.mkdir()
        keeper.make()
        self.assertEqual(len(self.ids(there)), 3)

    def test_a_copy_that_breaks_off_leaves_nothing_that_looks_whole(self):
        disk, there = self.elsewhere()
        keeper = self.keeper(to=str(disk))
        with mock.patch.object(shutil, "copytree", side_effect=OSError("No space left on device")):
            backup_commands.make(self.held, now=AT)
            there.mkdir()
            with self.assertRaisesRegex(OSError, "No space"):
                backup_plan.carried(self.held, plan_of(self.held))
        self.assertEqual(list(there.iterdir()), [])
        with mock.patch.object(backup_plan, "_sizes", side_effect=[{"a": 1}, {"a": 2}]), self.assertRaisesRegex(OSError, "not the same"):
            backup_plan.carried(self.held, plan_of(self.held))
        self.assertEqual(list(there.iterdir()), [])
        keeper.make()
        self.assertEqual(self.ids(there), self.ids())

    def test_two_workspaces_of_one_name_have_places_of_their_own(self):
        one, other = (backup_plan.place_of(Root(self.root.parent / side / "office"), Plan(to="/disk")) for side in "xy")
        self.assertNotEqual(one, other)
        self.assertTrue(one.name.startswith("efex-office-"))

    def test_what_macos_puts_beside_the_files_on_an_exfat_disk_is_no_difference(self):
        disk, there = self.elsewhere()
        copied = shutil.copy2

        def beside(source, target, **options):
            Path(target).with_name(f"._{Path(target).name}").write_text("attributes")
            return copied(source, target, **options)
        backup_commands.make(self.held, now=AT)
        there.mkdir()
        with mock.patch.object(shutil.copytree, "__defaults__", (False, None, beside, False, False)):
            self.assertEqual(backup_plan.carried(self.held, Plan(to=str(disk))), 1)

    def test_data_that_is_gone_is_a_fault_and_never_costs_the_last_good_backup(self):
        keeper = self.keeper(keep=2)
        good = backup_commands.make(self.held, now=AT, auto=True)["id"]
        self.data.unlink()
        for _ in range(3):
            keeper.make()
        self.assertIn(good, self.ids())
        self.assertEqual([item["title"] for item in Inbox(self.desk).open()], ["The backup is not complete"])

    def test_the_plan_can_be_changed_while_the_disk_is_away(self):
        disk, _ = self.elsewhere()
        self.run_cli("backup-plan", "--every", "day", "--to", str(disk))
        disk.rmdir()
        self.assertEqual(self.run_cli("backup-plan", "--every", "off", "--to", str(disk))[0], 0)
        self.assertEqual(plan_of(self.held), Plan("off", to=str(disk)))

    def test_an_app_that_fails_is_told_of(self):
        keeper = self.keeper()
        self.data.write_text("broken")
        keeper.make()
        self.assertEqual([(item["title"], "the store is locked" in item["detail"]) for item in Inbox(self.desk).open()], [("The backup is not complete", True)])

    def test_the_command_keeps_the_plan_and_refuses_what_cannot_work(self):
        disk, there = self.elsewhere()
        self.assertIn("No backup is made by itself", self.run_cli("backup-plan")[1])
        code, out, _ = self.run_cli("backup-plan", "--every", "day", "--at", "04:15", "--keep", "7", "--to", str(disk), "--json")
        self.assertEqual((code, json.loads(out)["folder"], plan_of(self.held)), (0, str(there), Plan("day", "04:15", 7, str(disk))))
        self.assertIn("every day at 04:15", self.run_cli("backup-plan")[1])
        for wrong in (("--at", "25:00"), ("--keep", "0"), ("--to", "relative"), ("--to", str(disk / "gone")), ("--to", str(self.root / "notes"))):
            self.assertEqual(self.run_cli("backup-plan", *wrong)[0], 2, wrong)
        self.assertEqual(self.run_cli("backup-plan", "--to", "")[0], 0)
        self.assertEqual(plan_of(self.held), Plan("day", "04:15", 7, ""))
        self.assertEqual(json.loads(self.run_cli("view", "backups")[1])["plan"]["at"], "04:15")
        self.assertRaises(RootError, Plan("hour").checked, self.held)
        self.assertTrue((self.root / FOLDER).parent.is_dir())
