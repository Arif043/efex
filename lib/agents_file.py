"""AGENTS.md of a root: what composes the skills, for every agent that works there.

The table of apps, the section on the knowledge base and the rules of working here, each between two marks,
are written by aios and written again whenever the root changes or its host starts: a new version of aios brings
its rules into every root. Everything else in the file belongs to the user and stays as it is. CLAUDE.md only
points to it, so both agents read the same text."""
from __future__ import annotations

from pathlib import Path

START, END = "<!-- aios:apps: written by 'aios add' and 'aios remove', do not edit -->", "<!-- /aios:apps -->"
KNOWN_START, KNOWN_END = "<!-- aios:knowledge: written by aios, do not edit -->", "<!-- /aios:knowledge -->"
WORK_START, WORK_END = "<!-- aios:work: written by aios, do not edit -->", "<!-- /aios:work -->"
KNOWLEDGE = """## Knowledge base

What the business knows lies in `{folder}/`: notes in Markdown, one idea per note, the name of the file is the
title, and a note links to another as `[[Title]]`. It is the shared context of every app: the folder of each
app holds a link `{folder}` to it.

- **An app's agent reads it and never writes it.** It looks there when it lacks context. What it learns that
  belongs there, it says in its answer under "For the knowledge base:".
- **The agent of the workspace keeps it**, through `{call} note-…` only and by the rules of the Zettelkasten:
  read `{home}/references/zettelkasten.md` directly before the first note you write or change. It searches
  before it writes, and writes down what an app's agent reported for the knowledge base. After new or rewritten
  notes an independent reviewer judges: `{home}/references/review.md`.
- **A person** may write there too, in the dashboard or with an editor. `{call} check` names what breaks the rules."""
WORK = """## Working here

The agent of this workspace hands work over. It never does a task of an app itself: what no app can do, it
reports. The knowledge base is its own work.

- **A task that belongs to one app:** hand it to that app's own agent, which knows its rules:
  `{call} ask <app> "<the task in full sentences, with every name and date it needs>"`.
  Do not call an app's command line yourself and do not change files in its folder.
- **An app's agent asks back:** answer in the same conversation, `{call} ask <app> --talk <name> "<answer>"`.
  The name stands under its answer. It still knows what was said; a new `ask` without `--talk` knows nothing.
- **A task across apps:** split it, hand each part to its app, connect the answers here.
- **What is there:** `{call} context`. **Is anything open:** `{call} check`.
- **Something cannot wait for the inbox:** ring the user, `{call} call --reason "<one line>" --text "<what
  happened and what you need>"`. Only for what costs money, a customer or a deadline within hours.
- **Automations, the inbox, calls, and when a task is done:** `{home}/references/workspace.md`. Read it before the
  first task of a run.
- In this folder itself only what aios keeps lives: this file, `aios.json`, the knowledge base. No app writes here."""
TEMPLATE = """# {title}

This folder composes skills into one workspace. Each app is a skill that works only in its own folder
and knows nothing of the others. What connects them stands in this file.

{start}
{end}

{known_start}
{known_end}

{work_start}
{work_end}

## The business

_Who this workspace is for, what it sells, how it speaks. Written by the user._

## Flows between apps

_None yet. A flow names the apps, the order and what is handed from one to the next._
"""
POINTER = "@AGENTS.md\n"


def said(app: dict) -> str:
    """What the app is for: what the user said of this one first, then what its skill says of every one."""
    return " ".join(part for part in (f"**{app['purpose']}**" if app.get("purpose") else "", app["description"]) if part)


def _table(apps: list[dict]) -> str:
    if not apps:
        return "_No app yet. Add one with `aios add <skill folder> <working directory>`._"
    rows = [f"| `{app['name']}` | {app['title']} | {said(app)} | `{app['folder']}` |" for app in apps]
    return "\n".join(["| App | Title | What it is for | Works in |", "|---|---|---|---|", *rows])


def _placed(text: str, start: str, end: str, inner: str) -> str:
    """The text with what stands between the two marks replaced. Marks that are missing are added at the end."""
    if start not in text or end not in text:
        text = text.rstrip("\n") + f"\n\n{start}\n{end}\n"
    head, rest = text.split(start, 1)
    return f"{head}{start}\n{inner}\n{end}{rest.split(end, 1)[1]}"


def _marks() -> dict:
    return {"start": START, "end": END, "known_start": KNOWN_START, "known_end": KNOWN_END, "work_start": WORK_START, "work_end": WORK_END}


def write(folder: Path, title: str, apps: list[dict], told: dict) -> None:
    """Creates the file, or replaces only what is aios's in an existing one: the table of apps, the section on the
    knowledge base and the rules of working here.
    told: what the texts name. call: the command line for this root; home: the folder of aios; folder: the name of
    the knowledge base's folder in the root."""
    path = folder / "AGENTS.md"
    text = path.read_text(encoding="utf-8") if path.is_file() else TEMPLATE.format(title=title, **told, **_marks())
    blocks = ((START, END, _table(apps)), (KNOWN_START, KNOWN_END, KNOWLEDGE.format(**told)), (WORK_START, WORK_END, WORK.format(**told)))
    for start, end, inner in blocks:
        text = _placed(text, start, end, inner)
    path.write_text(text, encoding="utf-8")
    if not (folder / "CLAUDE.md").exists():
        (folder / "CLAUDE.md").write_text(POINTER, encoding="utf-8")
