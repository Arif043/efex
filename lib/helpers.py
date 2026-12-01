"""The subagents of the workspace's agent, put into the folder it starts in. A coding agent that is opened there
finds them: Claude Code reads .claude/agents/<name>.md, Codex .codex/agents/<name>.toml. The agent of the dashboard
gets the same ones from the contract. They are copies, written again whenever the root is: change them in aios."""
from __future__ import annotations

from pathlib import Path

PLACES = ((".claude/agents", "*.md"), (".codex/agents", "*.toml"))  # where in the root, which form


def cleared(source: Path, folder: Path) -> None:
    """Takes the copies out of a folder they were put into once. Only files of the names aios wrote there."""
    for place, pattern in PLACES:
        for file in source.glob(pattern):
            (folder / place / file.name).unlink(missing_ok=True)


def placed(source: Path, root: Path) -> list[Path]:
    """Copies every subagent of the folder 'source' into the folder 'root', in both forms. Returns the files written."""
    written = []
    for place, pattern in PLACES:
        for file in sorted(source.glob(pattern)):
            target = root / place / file.name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(file.read_text(encoding="utf-8"), encoding="utf-8")
            written.append(target)
    return written
