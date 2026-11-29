"""Writes the form Codex reads beside every subagent of a folder:  python3 -m hostkit.codex_forms agents"""
import sys
from pathlib import Path

from .subagents import write_codex_forms

if __name__ == "__main__":
    for path in write_codex_forms(Path(sys.argv[1]).resolve()):
        print(path)
