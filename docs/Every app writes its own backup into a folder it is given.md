# Every app writes its own backup into a folder it is given

> An app names two commands under `backup` in `app.json`: `save` writes a copy of everything it keeps into a folder it is given, `restore` brings it back to the copy in that folder; efex keeps the copies of all apps in one place.

Part of: [[The app contract]]

```json
"backup": {
  "save": ["backup", "--to={folder}"],
  "restore": ["restore", "--from={folder}"]
}
```

## What the app does

- **`save`** is given an empty folder as `{folder}` and writes into it whatever it needs to come back: its
  database, its files. What that is, only the app knows. A SQLite file that may be written to at the same
  moment is copied through SQLite's own backup, not as a file. A command that ends with an error, or writes
  nothing, counts as failed.
- **`restore`** is given a folder that `save` of the same skill filled, and replaces what the app holds now
  with it.
- **What the user has to know** either command prints as a line that starts with `NOTE: `. efex shows these lines
  to the user, without the word; the rest of the output it does not show.
- **Nothing starts by itself after `restore`.** What waited or was at work in the copy (a run of the agent, a
  message, an upload) is held until a person starts it again, so nothing is done or sent twice. The app says how
  much it held as a `NOTE: `.
- Both commands are needed, and each must take `{folder}`: a copy nobody can bring back helps nobody. An app
  that names no `backup` is not saved, and is listed as such so nobody takes it for saved.

Why the app and not efex: only the app writes in its folder ([[Every app works only in its own folder]]),
and a host reaches it only through its command line ([[The host reaches a skill only through its command line]]).

## What efex does

- **One place.** A backup is the folder `<root>/_backups/<id>/`, its id the moment it was begun
  (`20261222-101500`). Each app that was saved has a folder of its name in it; `backup.json` says for every
  app whether it was saved, failed (with what its command said) or names no backup. No app may work in
  `_backups`.
- **Whole or not there.** A backup is made under a hidden name and put in place when every app was asked. One
  in which no app was saved is not kept.
- **One app does not stop the others.** Where all are brought back and one refuses, e.g. because a run is at work
  in it, the others are brought back all the same, and the one is named with its reason.
- **A copy reaches only the app it was made of.** `restore` is refused for an app that is gone, or that is of
  another skill now than when it was saved.

| Command | What it does |
|---|---|
| `backup [app]` | a backup of every app and of what efex itself keeps, or of the one app named |
| `backups` | the backups and what each holds |
| `backup-restore <id> [app]` | brings the app back, or every app saved in it that is still here |
| `backup-restore <id> --workspace` | brings back what efex itself keeps; the apps and the accounts stay |
| `backup-remove <id>` | removes a backup |
| `backup-plan` | when backups are made by themselves, how many stay, and the second place |

In the dashboard the page Backups does the same, for an administrator only; bringing an app back asks first.

## What efex itself keeps

A backup of the whole workspace also holds what efex keeps in the root, in the folder `_workspace` of the
backup (no app can have that name): the context with the versions of its notes, `efex.sqlite`,
`accounts.sqlite`, `efex.json` and `AGENTS.md`. The databases are copied through SQLite's own backup. A backup
of one app alone (`backup shop`) holds no such part.

`backup-restore <id> --workspace` brings back the context, `efex.sqlite` (inbox, runs, chats, the sealed vault),
`AGENTS.md` with the business, and the settings of `efex.json` (the automations, the calls, the voice). Two
things stay as they are now:

- **The list of apps.** A list of before may name skills that are gone. Apps are brought back one by one.
- **The accounts.** Nobody is to be locked out by a password of before. `accounts.sqlite` lies in the backup
  for whoever sets a workspace up again by hand.

The key of the vault lies outside the workspace ([[The vault keeps keys sealed and shows no value]]) and is in
no backup: on another computer the sealed entries cannot be opened.

## Where the copies lie

In the workspace itself, so they protect against a mistake, not against the loss of the computer: for that, name a
second place, and let backups be made by themselves ([[Backups are made by themselves and copied to a second place]]).

## See also

- [[app.json is the contract between a skill and a host]] — the other fields
- [[A root is a folder that lists skills as apps]] — what else lies in the root

Source: host/contract.py, `_backup`; lib/backups.py; lib/backup_commands.py; lib/backup_workspace.py; web/static/js/backups.js, backup-charts.js, backup-figures.js
