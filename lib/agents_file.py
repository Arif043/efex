"""AGENTS.md of a root: what composes the skills, for every agent that works there.

The table of apps between two marks is written by this skill. Everything else in the file belongs to
the user and stays as it is. CLAUDE.md only points to it, so both agents read the same text."""
from __future__ import annotations

from pathlib import Path

START, END = "<!-- aios:apps: written by 'aios add' and 'aios remove', do not edit -->", "<!-- /aios:apps -->"
TEMPLATE = """# {title}

This folder composes skills into one workspace. Each app is a skill that works only in its own folder
and knows nothing of the others. What connects them stands in this file.

{start}
{end}

## Working here

The agent of this workspace hands work over. It never does a task itself: what no app can do, it reports.

- **A task that belongs to one app:** hand it to that app's own agent, which knows its rules:
  `{call} ask <app> "<the task in full sentences, with every name and date it needs>"`.
  Do not call an app's command line yourself and do not change files in its folder.
- **An app's agent asks back:** answer in the same conversation, `{call} ask <app> --talk <name> "<answer>"`.
  The name stands under its answer. It still knows what was said; a new `ask` without `--talk` knows nothing.
- **A task across apps:** split it, hand each part to its app, connect the answers here.
- **What is there:** `{call} context`. **Is anything open:** `{call} check`.
- In this folder itself only this file and `aios.json` live. No app writes here.

## The business

_Who this workspace is for, what it sells, how it speaks. Written by the user._

## Flows between apps

_None yet. A flow names the apps, the order and what is handed from one to the next._
"""
POINTER = "@AGENTS.md\n"


def _table(apps: list[dict]) -> str:
    if not apps:
        return "_No app yet. Add one with `aios add <skill folder> <working directory>`._"
    rows = [f"| `{app['name']}` | {app['title']} | {app['description']} | `{app['folder']}` |" for app in apps]
    return "\n".join(["| App | Title | What it is for | Works in |", "|---|---|---|---|", *rows])


def write(folder: Path, title: str, call: str, apps: list[dict]) -> None:
    """Creates the file, or replaces only the table in an existing one."""
    path = folder / "AGENTS.md"
    text = path.read_text(encoding="utf-8") if path.is_file() else TEMPLATE.format(title=title, call=call, start=START, end=END)
    if START not in text or END not in text:
        text = text.rstrip("\n") + f"\n\n{START}\n{END}\n"
    head, rest = text.split(START, 1)
    path.write_text(f"{head}{START}\n{_table(apps)}\n{END}{rest.split(END, 1)[1]}", encoding="utf-8")
    if not (folder / "CLAUDE.md").exists():
        (folder / "CLAUDE.md").write_text(POINTER, encoding="utf-8")
