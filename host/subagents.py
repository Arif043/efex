"""The subagents a skill brings for its own agent: one Markdown file each in a folder the contract names
(by convention `agents/`):

    ---
    name: board-worker
    description: Does the task of one card …
    tools: Bash, WebSearch
    model: inherit
    ---
    What the subagent is told.

The app's agent may hand work to them and to nobody else. This file knows the definition only. How a kind of
agent reads it is that kind's own matter (agents/): one takes the file as it is, another needs a form of its
own beside it, written from the Markdown and never by hand:  python3 -m host.forms <skill>/agents

A served host also puts them where the user's own agents find them in every folder (lent). So an agent a person
starts by hand has the same helpers as the one of the dashboard."""
from __future__ import annotations

from pathlib import Path

from .agents import KINDS
from .contract import HostError

PASSED_ON = ("model", "effort", "maxTurns")  # further fields of the head, handed on as they are


def _parsed(file: Path, *, for_forms: bool = False) -> tuple[str, dict]:
    """Name and definition of the subagent a file describes."""
    text = file.read_text(encoding="utf-8")
    if not text.startswith("---\n") or "\n---\n" not in text[4:]:
        raise HostError(f"{file}: a subagent starts with its name, description and tools between two lines '---'")
    head, prompt = text[4:].split("\n---\n", 1)
    fields = dict((part.strip() for part in line.split(":", 1)) for line in head.splitlines() if ":" in line)
    if not fields.get("name") or not fields.get("description") or not prompt.strip():
        raise HostError(f"{file}: a subagent needs a name, a description and what it is told")
    tools = [tool.strip() for tool in fields.get("tools", "").split(",") if tool.strip()]
    more = {key: fields[key] for key in PASSED_ON if fields.get(key)}
    # Only generated role files use this restriction. Keep the Claude API's tool list unchanged.
    if for_forms and fields.get("sandbox") == "read-only":
        more["sandbox"] = "read-only"
    return fields["name"], {"description": fields["description"], "prompt": prompt.strip(), **({"tools": tools} if tools else {}), **more}


def subagents(skill: Path, folder: str) -> dict:
    """name -> definition for every subagent of the skill. No folder named: none."""
    found = sorted((skill / folder).glob("*.md")) if folder else []
    return dict(_parsed(file) for file in found)


def forms(folder: Path) -> dict:
    """file -> text: what the kinds of agents need beside the subagents of the folder to read them."""
    helpers = dict(_parsed(file, for_forms=True) for file in sorted(folder.glob("*.md")))
    return {file: text for kind in KINDS for file, text in kind.forms(folder, helpers).items()}


def write_forms(folder: Path) -> list[Path]:
    """Writes those files. Returns them."""
    for file, text in forms(folder).items():
        file.write_text(text, encoding="utf-8")
    return list(forms(folder))


def stale(folder: Path) -> list[Path]:
    """The forms that are missing or no longer say what the definitions say: write them again (forms.py)."""
    return [file for file, text in forms(folder).items() if not file.is_file() or file.read_text(encoding="utf-8") != text]


def lent(skill: Path, folder: str, home: Path | None = None) -> list[Path]:
    """Puts every subagent of the skill where the user's own agents find it, each kind in its own way. Returns
    what is there now through this host. home: the user's folder, their own unless a test names another."""
    helpers = subagents(skill, folder)
    return [path for kind in KINDS for path in kind.lend(skill / folder, helpers, home or Path.home())] if helpers else []
