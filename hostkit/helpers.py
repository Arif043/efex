"""The subagents a skill brings for its own agent: one Markdown file each in a folder the contract names.

    ---
    name: board-worker
    description: Does the task of one card …
    tools: Bash, WebSearch
    ---
    What the subagent is told.

The app's agent may hand work to them and to nobody else."""
from __future__ import annotations

from pathlib import Path

from .contract import HostError


def _parsed(file: Path) -> tuple[str, dict]:
    """Name and definition of the subagent a file describes."""
    text = file.read_text(encoding="utf-8")
    if not text.startswith("---\n") or "\n---\n" not in text[4:]:
        raise HostError(f"{file}: a subagent starts with its name, description and tools between two lines '---'")
    head, prompt = text[4:].split("\n---\n", 1)
    fields = dict((part.strip() for part in line.split(":", 1)) for line in head.splitlines() if ":" in line)
    if not fields.get("name") or not fields.get("description") or not prompt.strip():
        raise HostError(f"{file}: a subagent needs a name, a description and what it is told")
    tools = [tool.strip() for tool in fields.get("tools", "").split(",") if tool.strip()]
    return fields["name"], {"description": fields["description"], "prompt": prompt.strip(), **({"tools": tools} if tools else {})}


def helpers(skill: Path, folder: str) -> dict:
    """name -> definition for every subagent of the skill. No folder named: none."""
    found = sorted((skill / folder).glob("*.md")) if folder else []
    return dict(_parsed(file) for file in found)
