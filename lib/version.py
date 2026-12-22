"""Which efex this is. The number is that of the last release and changes only with the next one; a clone that has
moved on since then, or was changed by hand, says so, because a report about it is not one about the release."""
from __future__ import annotations

import subprocess
from pathlib import Path

VERSION = "0.1.0"
HOME = Path(__file__).resolve().parent.parent


def named(home: Path = HOME, run=subprocess.run) -> str:
    """'0.1.0' for the release itself and for a copy without Git, otherwise with the commit: '0.1.0 (f0282d0, changed)'."""
    if not (home / ".git").exists():
        return VERSION
    try:
        done = run(["git", "-C", str(home), "describe", "--tags", "--match", f"v{VERSION}", "--exact-match", "--dirty=, changed"],
                   capture_output=True, text=True, timeout=10, check=False)
        if done.returncode == 0 and done.stdout.strip() == f"v{VERSION}":
            return VERSION
        done = run(["git", "-C", str(home), "describe", "--always", "--exclude=*", "--dirty=, changed"],
                   capture_output=True, text=True, timeout=10, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return VERSION
    commit = done.stdout.strip()
    return f"{VERSION} ({commit})" if done.returncode == 0 and commit else VERSION
