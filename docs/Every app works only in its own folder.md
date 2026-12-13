# Every app works only in its own folder

> Each app writes only in its own working directory inside the root and knows nothing of the other apps; what they share is the context.

Part of: [[The root]]

Every app of a root is a skill hooked in with a working directory, `<root>/<folder>/`. Only that skill
writes there. The other apps do not know it exists.

What follows from it:

- **Apps cannot disturb each other.** The host runs each skill through its own command line, one process
  per request, and never imports its code.
- **Nobody else changes an app's files.** The rules aios writes for the workspace's agent say so: an app's
  folder and command line are the app's. The workspace's agent does not call an app's command line itself
  and does not change files in its folder; it hands the app a task with `ask` instead.
- **The root itself holds only what aios keeps:** `AGENTS.md`, `aios.json`, the context and the
  agent's own folder. No app writes there.
- **The shared part is the context.** Every app's folder holds a link `context` to it, with its notes and
  files. An app's agent reads it and never writes it; what it learns for it, it reports at the end of its answer
  under "For the context:".

Because a working directory is a folder inside the root, the agent of an app that starts there also reads
`AGENTS.md` of the root above it, and so knows the business and the context.

## See also

- [[A root is a folder that lists skills as apps]] — where the folders are listed
- [[The host reaches a skill only through its command line]] — how the host keeps apps apart
- [[ask hands a task to the agent of one app]] — how work reaches an app from outside
- [[Every app shares the context of the root]] — the one thing apps share

Source: README.md, opening and table "In the root"; lib/agents_file.py, block "Working here" and "Context"; host/README.md, opening
