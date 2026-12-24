"""The past of the notes: every change of a note is kept as a version, so it can be seen and taken back.

The folder of the notes is a Git repository of its own, made the first time something is kept. Nothing leaves this
computer: it has no remote. Whoever changes a note through efex leaves a version with who it was and what was
done; what somebody changed with an editor is kept as a version of its own the next time efex looks.
Typing in the dashboard saves again and again: saves of one note by one person are one version for as long as
they follow each other within a minute, and for five minutes at the most. A pause, or a long stretch of writing,
begins a new version.

Without Git on this computer the notes work as before and has no past."""
from __future__ import annotations

import shutil
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

OUTSIDE = "outside"          # who changed something without efex: an editor, another program
AGENT = "agent"              # the agent of the workspace
PAUSE = timedelta(minutes=1)    # a save that comes later than this after the last one begins a new version
LONGEST = timedelta(minutes=5)  # and so does one that comes later than this after the version began
LEFT_OUT = ".obsidian/\n.DS_Store\n.trash/\n"  # what an editor keeps for itself is no knowledge
FIELDS = "%H%x1f%aI%x1f%an%x1f%s%x1f%P"   # version, when, who, what, the version before it
LAST = "%aI%x1f%cI%x1f%an%x1f%s"         # when the last version began, when it was last saved into, who, what


class History:
    def __init__(self, folder: Path) -> None:
        self._folder = folder

    def _git(self, *args: str, who: str = "efex") -> subprocess.CompletedProcess:
        identity = ["-c", f"user.name={who}", "-c", "user.email=efex@localhost", "-c", "core.quotepath=false", "-c", "commit.gpgsign=false"]
        return subprocess.run(["git", *identity, *args], cwd=self._folder, capture_output=True, text=True, check=False)

    def ready(self) -> bool:
        """Whether versions can be kept here; makes the repository the first time."""
        if not shutil.which("git") or not self._folder.is_dir():
            return False
        if not (self._folder / ".git").exists():
            self._git("init", "--quiet")
            (self._folder / ".git" / "info" / "exclude").write_text(LEFT_OUT, encoding="utf-8")
        return True

    def _joins(self, what: str, who: str) -> bool:
        """Whether this save only goes on with the last version: the same person, the same one note, without a
        pause since the last save and not long after that version began."""
        last = self._git("log", "-1", f"--format={LAST}").stdout.strip().split("\x1f")
        if len(last) < 4 or last[2] != who or last[3] != what:
            return False
        staged = self._git("diff", "--cached", "--name-only").stdout.splitlines()
        before = self._git("show", "--name-only", "--format=", "HEAD").stdout.splitlines()
        began, saved, now = datetime.fromisoformat(last[0]), datetime.fromisoformat(last[1]), datetime.now().astimezone()
        return staged == before and len(staged) == 1 and now - saved < PAUSE and now - began < LONGEST

    def kept(self, what: str, who: str, *, separate: bool = False) -> bool:
        """Keeps everything that changed as one version. False if nothing changed, or nothing can be kept."""
        if not self.ready():
            return False
        self._git("add", "--all")
        if self._git("diff", "--cached", "--quiet").returncode == 0:
            return False
        more = ["--amend", "--no-edit"] if not separate and self._joins(what, who) else ["--message", what]  # its beginning stays the version's time
        return self._git("commit", "--quiet", f"--author={who} <efex@localhost>", *more, who=who).returncode == 0

    def of(self, path: str) -> list[dict]:
        """The versions of the note that lies at this path now, the newest first, also from before it was renamed
        or moved. path: under which name it lay in that version."""
        if not self.ready():
            return []
        told = self._git("log", "--follow", "--name-only", f"--format=%x1e{FIELDS}", "--", path).stdout
        return [_version(entry) for entry in told.split("\x1e") if entry.strip()]

    def at(self, version: str, path: str) -> str:
        """What the note said in that version."""
        return self._git("show", f"{version}:{path}").stdout

    def changed(self, version: str, path: str) -> str:
        """What that version changed in the note, as lines taken away (-) and lines added (+)."""
        patch = self._git("show", "--format=", "--unified=2", version, "--", path).stdout
        return "\n".join(line for line in patch.splitlines() if line[:1] in "+- " and not line.startswith(("+++", "---")))

    def removed(self) -> list[dict]:
        """The notes that are gone, the one removed last first: where each lay, and its last version."""
        if not self.ready():
            return []
        told = self._git("log", "--diff-filter=D", "--name-only", f"--format=%x1e{FIELDS}").stdout
        gone = [{**_version(f"{entry.splitlines()[0]}\n{path}"), "version": f"{entry.split(chr(0x1f))[0].strip()}~1"}
                for entry in told.split("\x1e") if entry.strip() for path in entry.splitlines()[1:] if path.endswith(".md")]
        return [entry for entry in gone if not (self._folder / entry["path"]).exists()]


def _version(entry: str) -> dict:
    head, *paths = [line for line in entry.strip().splitlines() if line.strip()]
    version, time, who, what, before = head.split("\x1f")
    path = paths[0] if paths else ""
    folder, _, name = path.rpartition("/")
    return {"version": version, "time": time[:19], "who": who, "what": what, "path": path, "title": name.removesuffix(".md"), "folder": folder,
            "first": not before.strip()}  # the notes as they were when their past began
