"""Subagents as Codex reads them: a role is a .toml with developer_instructions, named with underscores.

It is written from the definition of the subagent, never by hand, and lies beside it. Codex takes no link for a
role, so the one in the user's own folder is a copy; only a form written here is written over."""
from __future__ import annotations

from pathlib import Path

from .events import AgentError

WRITTEN = "# Written from "  # how a role of this package begins
EFFORTS = ("low", "medium", "high")
SHELF = (".codex/agents", ".toml")  # where below a person's folder Codex looks for roles


def role_name(name: str) -> str:
    return name.replace("-", "_")


def form(name: str, definition: dict) -> str:
    """The subagent as Codex reads it. Its tools are not named there: Codex decides by its sandbox."""
    if "'''" in definition["prompt"]:
        raise AgentError(f"{name}: what a subagent is told must not contain three single quotes in a row")
    effort = definition.get("effort") if definition.get("effort") in EFFORTS else "medium"
    sandbox = 'sandbox_mode = "read-only"\n' if definition.get("sandbox") == "read-only" else ""
    described = definition["description"].replace("\\", "\\\\").replace('"', '\\"')
    return (f'{WRITTEN}{name}.md. Change that file, then write this one again.\n'
            f'name = "{role_name(name)}"\ndescription = "{described}"\nmodel_reasoning_effort = "{effort}"\n'
            f"{sandbox}developer_instructions = '''\n{definition['prompt']}\n'''\n")


def forms(folder: Path, helpers: dict) -> dict:
    return {folder / f"{role_name(name)}{SHELF[1]}": form(name, definition) for name, definition in helpers.items()}


def roles(folder: Path | None, helpers: dict) -> dict:
    """name -> {"description", "file"} for every helper whose role lies in the folder."""
    files = {role_name(name): (folder / f"{role_name(name)}{SHELF[1]}", definition) for name, definition in helpers.items()} if folder else {}
    return {name: {"description": definition["description"], "file": str(file)} for name, (file, definition) in files.items() if file.is_file()}


def lend(folder: Path, helpers: dict, home: Path) -> list:
    put = []
    for name in map(role_name, helpers):
        source, target = folder / f"{name}{SHELF[1]}", home / SHELF[0] / f"{name}{SHELF[1]}"
        target.parent.mkdir(parents=True, exist_ok=True)
        mine = not target.is_symlink() and (not target.is_file() or target.read_text(encoding="utf-8").startswith(WRITTEN))
        if source.is_file() and mine:
            target.write_text(source.read_text(encoding="utf-8"), encoding="utf-8")
            put.append(target)
    return put
