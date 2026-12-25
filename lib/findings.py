"""What a command found that looks at many things and changes none: each a Finding with how it stands and, where
something is to be done, what. 'doctor' looks at a workspace so, 'skill-check' at a skill."""
from __future__ import annotations

import sys
from dataclasses import dataclass

GOOD, OPEN, BAD = "good", "open", "bad"  # open: it works, but something is missing. bad: something does not work
SIGNS = {GOOD: "✓", OPEN: "!", BAD: "✗"}


@dataclass(frozen=True)
class Finding:
    what: str
    state: str
    said: str
    fix: str = ""  # what to do about it, a command where there is one


def shown(found: list) -> None:
    """One line each, below it what to do; then the count."""
    width = max((len(one.what) for one in found), default=0) + 2
    for one in found:
        print(f"{SIGNS[one.state]} {one.what + ':':<{width}}{one.said}")
        if one.fix:
            print(f"{'':{width + 2}}{one.fix}")
    bad, missing = (sum(one.state == state for one in found) for state in (BAD, OPEN))
    print("\n" + ("All is well." if not bad + missing else f"{bad} to put right, {missing} that could be better."))


def ended(found: list) -> None:
    """Exit code 1 if something does not work, for whoever calls the command from a program."""
    if any(one.state == BAD for one in found):
        sys.exit(1)
