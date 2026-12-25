# A workspace says what it lacks and how to put it right

> `efex doctor` looks at everything a workspace needs, from Python to the last backup, and says beside each trouble what to do about it. It changes nothing.

Part of: [[The root]]

It looks at Python and the programs efex starts, whether the folder can be written, the room on the disk, whether an
agent is installed and somebody is signed in to it, the accounts, every app, the entries of the vault the apps ask for,
whether the dashboard answers and the service runs, and how old the last backup is.

- **Three states.** `✓` works. `!` works, but something is missing, e.g. no backup yet. `✗` does not work; then the
  command ends with exit code 1, so a program can ask it.
- **Every trouble comes with its remedy**, a command to type where there is one.
- **It answers without a workspace too**: then it looks at the computer only and says how to begin. It never asks which
  folder is meant: outside a workspace it takes `~/workspace`, if there is one.
- **`--json`** says the same for a program.

A look that fails itself is a finding like the others, so one broken part hides nothing. A new cause of trouble is one
function more in `lib/doctor.py`.

## See also

- [[A new workspace is set up in the browser]] — the way in that asks for the same things
- [[The service keeps the host running]] — where its log lies
- [[A new skill begins from one that runs]] — `skill-check` looks at a skill in the same way

Source: lib/doctor.py; lib/findings.py
