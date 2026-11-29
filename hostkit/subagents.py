"""The subagents a skill brings for its own agent: one Markdown file each in a folder the contract names
(by convention `agents/`), in the form Claude Code reads:

    ---
    name: board-worker
    description: Does the task of one card …
    tools: Bash, WebSearch
    model: inherit
    ---
    What the subagent is told.

The app's agent may hand work to them and to nobody else. Codex reads another form, a `.toml` beside each
file. It is written from the Markdown, never by hand:  python3 -m hostkit.codex_forms <skill>/agents"""
from __future__ import annotations

from pathlib import Path

from .contract import HostError

PASSED_ON = ("model", "effort", "maxTurns")  # further fields of the head that Claude Code takes as they are
EFFORTS = ("low", "medium", "high")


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
    more = {key: fields[key] for key in PASSED_ON if fields.get(key)}
    return fields["name"], {"description": fields["description"], "prompt": prompt.strip(), **({"tools": tools} if tools else {}), **more}


def subagents(skill: Path, folder: str) -> dict:
    """name -> definition for every subagent of the skill. No folder named: none."""
    found = sorted((skill / folder).glob("*.md")) if folder else []
    return dict(_parsed(file) for file in found)


def codex_name(name: str) -> str:
    """Codex names its subagents with underscores."""
    return name.replace("-", "_")


def codex_form(name: str, definition: dict) -> str:
    """The same subagent as Codex reads it. Its tools are not named there: Codex decides by its sandbox."""
    if "'''" in definition["prompt"]:
        raise HostError(f"{name}: what a subagent is told must not contain three single quotes in a row")
    effort = definition.get("effort") if definition.get("effort") in EFFORTS else "medium"
    described = definition["description"].replace("\\", "\\\\").replace('"', '\\"')
    return (f'# Written from {name}.md by hostkit.codex_forms. Change that file, then write this one again.\n'
            f'name = "{codex_name(name)}"\ndescription = "{described}"\nmodel_reasoning_effort = "{effort}"\n'
            f"developer_instructions = '''\n{definition['prompt']}\n'''\n")


def codex_roles(skill: Path, folder: str) -> dict:
    """name -> {"description", "file"} for every subagent whose Codex form lies beside it."""
    files = {codex_name(name): (skill / folder / f"{codex_name(name)}.toml", definition) for name, definition in subagents(skill, folder).items()}
    return {name: {"description": definition["description"], "file": str(file)} for name, (file, definition) in files.items() if file.is_file()}


def write_codex_forms(folder: Path) -> list[Path]:
    """Writes the Codex form beside every subagent of the folder. Returns the files written."""
    written = []
    for name, definition in subagents(folder.parent, folder.name).items():
        target = folder / f"{codex_name(name)}.toml"
        target.write_text(codex_form(name, definition), encoding="utf-8")
        written.append(target)
    return written

