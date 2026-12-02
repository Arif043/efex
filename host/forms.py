"""Writes what the kinds of agents need beside the subagents of a folder to read them:  python3 -m host.forms agents"""
import sys
from pathlib import Path

from .subagents import write_forms

if __name__ == "__main__":
    for path in write_forms(Path(sys.argv[1]).resolve()):
        print(path)
