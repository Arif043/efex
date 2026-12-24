# A root keeps the skills of its apps in _skills

> Every skill a workspace uses is a copy in `<root>/_skills/<name>/`, taken from a folder, a ZIP or a Git repository; the host serves no skill from anywhere else.

Part of: [[The root]]

`add` takes a skill in, `update` brings a new version of one that is there:

```
efex.py add ~/Downloads/shop.zip orders
efex.py add https://github.com/someone/shop.git
efex.py update ~/Downloads/shop-2.zip
```

- **A copy, not a link.** So a workspace is whole in its folder, and a change to the folder a skill came from
  reaches it only with `update`. Apps of one skill (clones) share one copy. `.git`, `__pycache__` and the like
  are left out.
- **Looked at before it comes in.** `add --look` prints as JSON what the skill brings beside its pages:
  commands, webhooks, servers it talks to, its workers, secrets. In the dashboard an administrator sees this before
  "Add", in Settings, Apps; "Update" in the row of an app takes only a new version of that app's skill. It
  matters: an app runs on this computer with the rights of the workspace.
- **Checked.** One `app.json`, at the top or in the one folder there; no path out of a ZIP, no link in one, no
  link out of a skill; at most 1 GB and 50,000 files unpacked. Nothing of the root changes before all of it held.
- **A new version replaces the folder as a whole**, and the working directories of its apps, with their data,
  stay. A running host mounts the apps of that skill anew.
- **The skill goes with its last app**: `remove` deletes the copy once no app uses it. It can be taken in again.
- **One process at a time.** A host runs many commands at once; a lock in `_skills/` lets only one change the
  skills, and `efex.json` is written beside and then put in place, so nobody reads half of it.

Python packages a skill needs beyond the standard library are not installed: `"python"` in its contract is the
host's interpreter.

A root of an older efex named skills anywhere on the computer. The first command run on it copies each into
`_skills/` once and says so on the error output.

## See also

- [[A root is a folder that lists skills as apps]] — where `_skills/` lies beside the rest
- [[app.json is the contract between a skill and a host]] — what a skill must bring to come in
- [[A running host follows the apps the root names]] — why an added or updated app is there without a new start
- [[Routes map addresses under api to commands]] — the routes that take a ZIP from the dashboard

Source: README.md, "Skills in the root"; lib/skills.py; lib/commands.py (`add`, `update`, `taken_in`)
