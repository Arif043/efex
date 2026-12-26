# Backups are made by themselves and copied to a second place

> `backup-plan` makes a backup every day or every Sunday while the host runs, keeps the last of them, and copies each into a folder elsewhere, best on another disk.

Part of: [[The root]]

    efex.py backup-plan --every day --at 03:00 --keep 14 --to /Volumes/Safe

It is off until a person switches it on, here or on the page Backups (administrators only). It is kept in
`efex.json` as the setting `backups`.

- **A time that passed is made up for once.** If efex did not run at 03:00, the backup is made when it starts again,
  by the clock the automations use.
- **What makes room.** Of the backups made by themselves the last `--keep` stay. One a person made is never removed
  by itself, and neither is the newest in which nothing failed, so a fault that lasts for weeks pushes out no good copy.
- **The second place** gets every backup, also those a person made, into `<folder>/efex-<folder of the workspace>-<mark>/<id>`; the mark comes from where the workspace lies, so two of one name stay apart.
  A copy is put in place only when every file of it is there in its full size. Removing a backup on the page leaves
  its copy in the second place.
- **A folder that is not there is not made.** Without its disk `/Volumes/Safe` would be a folder of this computer.
  What was missed is copied with the next backup.
- **What went wrong is said.** An app that was not saved, a disk that is away: a notice in the inbox, once until it
  is dealt with, and an entry in the record.

The copies are not encrypted: who has the disk can read the notes, the files and the data of the apps. The entries of
the vault stay sealed, because their key is in no backup.

**After the loss of the computer:** make a workspace, take its skills in again, copy the folders of the second place
into its `_backups`, and bring them back with `backup-restore <id> --workspace` and `backup-restore <id>`.

## See also

- [[Every app writes its own backup into a folder it is given]] — what a backup holds
- [[Automations start on events, by the clock or by hand]] — the clock

Source: lib/backup_plan.py; lib/schedule.py; web/static/js/backups.js
