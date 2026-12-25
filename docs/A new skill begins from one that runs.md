# A new skill begins from one that runs

> `efex new-skill "<title>"` writes a small app that already does everything a workspace asks of one, to be changed into your own; `efex skill-check <folder>` tries a skill out and says what a workspace would stumble over.

Part of: [[The app contract]]

What is written is no empty frame but a list of entries that can be added, ticked off and removed: a contract
(`app.json`), a guide for the agent (`SKILL.md`), a command line, one module that keeps the data in SQLite, a page of
widgets with the chat, events, a check, a widget, a search, a backup, and tests that pass. So every field of the
contract is seen at work before it is changed, and nothing has to be known by heart.

    efex new-skill "Reading list"                       # writes ./reading-list
    efex skill-check reading-list                       # tries it out
    efex --root ~/workspace add reading-list            # takes it in
    efex --root ~/workspace update reading-list         # after a change

`skill-check` takes what `add` takes: a folder, a ZIP or a Git repository. It reads the contract as a workspace would,
then runs the commands named in it, in a folder that is empty and removed afterwards: the addresses that read, the first
use (`setup.run`, else `init`), the check, the events, the widgets, the search, a backup and its way back. What a skill
does without (`!`) and what is broken (`✗`, exit code 1) are kept apart. It runs code of the skill, so look at a
stranger's skill first.

The template lies in `templates/skill`. A test makes a skill of it, runs its tests, takes it into a workspace and checks
it, so it cannot fall behind the contract.

## See also

- [[app.json is the contract between a skill and a host]] — what each field means
- [[Every app builds from the widgets of the design system]] — what its page is built from
- [[An app sets up its chat with its agent as the CRM does]] — a chat that knows what is open

Source: lib/skill_making.py; templates/skill
