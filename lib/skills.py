"""The skills of a root lie in the root: <root>/_skills/<name>/, one folder per skill, whatever apps use it. A
skill comes in as a copy, from a folder on this computer, a ZIP or a Git repository; nothing outside the root is
served. A new version replaces the folder of the skill and leaves the working directories of its apps, and so
their data, where they are."""
from __future__ import annotations

import contextlib
import fcntl
import os
import shutil
import stat
import subprocess
import tempfile
import zipfile
from pathlib import Path, PurePosixPath

from host import HostError, load

from root import FOLDER, NAME, Root, RootError

LEFT_OUT = shutil.ignore_patterns(".git", "__pycache__", ".pytest_cache", ".DS_Store", "__MACOSX")
MAX_BYTES = 1_000_000_000   # unpacked, all files of a ZIP together
MAX_FILES = 50_000
GIT_SECONDS = 300
# Why Git got nothing, in words for whoever pressed a button; the pages know them in every language. The marks are how
# Git and the big hosts say it: a private repository looks the same as one that does not exist.
CLOSED = "This skill is not public, or its address is wrong. Whoever publishes it has to open it first, or the computer efex runs on has to be signed in to Git there."
OFFLINE = "The server this skill lies on could not be reached. Is the computer efex runs on connected to the internet?"
REASONS = ((OFFLINE, ("could not resolve host", "couldn't connect", "failed to connect", "connection timed out", "network is unreachable")),
           (CLOSED, ("could not read username", "could not read password", "repository not found", "authentication failed", "permission denied", "error: 403", "error: 404", "does not exist")))


def folder(root: Root) -> Path:
    return root.folder / FOLDER


_held = {}  # root folder -> how deep this process holds its lock


@contextlib.contextmanager
def locked(root: Root):
    """One process at a time changes the skills of a root: a host runs many commands at once, and each may find
    the same skill still to be taken in. Held again inside the same process, it does not wait for itself."""
    key = str(root.folder.resolve())
    if _held.get(key):
        _held[key] += 1
        try:
            yield
        finally:
            _held[key] -= 1
        return
    folder(root).mkdir(parents=True, exist_ok=True)
    with (folder(root) / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        _held[key] = 1
        try:
            yield
        finally:
            _held[key] = 0
            fcntl.flock(lock, fcntl.LOCK_UN)


def is_git(source: str) -> bool:
    return source.startswith(("https://", "http://", "ssh://", "git://", "file://", "git@")) or source.endswith(".git")


def _unzipped(archive: Path, into: Path) -> None:
    """Every entry is checked before one is written: no path out of the folder, no link, not too much."""
    try:
        with zipfile.ZipFile(archive) as held:
            entries = [entry for entry in held.infolist() if not entry.filename.startswith("__MACOSX/")]
            if len(entries) > MAX_FILES or sum(entry.file_size for entry in entries) > MAX_BYTES:
                raise RootError("The ZIP is too large to be a skill")
            for entry in entries:
                path = PurePosixPath(entry.filename.replace("\\", "/"))
                if path.is_absolute() or ".." in path.parts:
                    raise RootError(f"The ZIP holds a path out of its folder: {entry.filename}")
                if stat.S_ISLNK(entry.external_attr >> 16):
                    raise RootError(f"The ZIP holds a link, which a skill may not bring: {entry.filename}")
            for entry in entries:
                held.extract(entry, into)
                mode = (entry.external_attr >> 16) & 0o755
                if mode and not entry.is_dir():
                    os.chmod(into / entry.filename, mode | 0o600)  # a script stays runnable
    except zipfile.BadZipFile:
        raise RootError(f"{archive.name} is no ZIP file") from None


def _cloned(address: str, into: Path) -> None:
    try:
        done = subprocess.run(["git", "clone", "--depth", "1", "--quiet", "--", address, str(into / "repo")],
                              capture_output=True, text=True, timeout=GIT_SECONDS, env={**os.environ, "GIT_TERMINAL_PROMPT": "0", "LC_ALL": "C"})
    except FileNotFoundError:
        raise RootError("Git is not on this computer, so a skill cannot be taken from a repository") from None
    except subprocess.TimeoutExpired:
        raise RootError(f"{address} did not answer within {GIT_SECONDS} seconds") from None
    if done.returncode != 0:
        said = done.stderr.strip()
        why = next((why for why, marks in REASONS if any(mark in said.lower() for mark in marks)), "")
        raise RootError(why or f"{address} could not be cloned: {said or 'no answer'}")


def _top(unpacked: Path) -> Path:
    """The folder of the skill in what came: app.json at the top, or in the one folder there."""
    if (unpacked / "app.json").is_file():
        return unpacked
    inner = [entry for entry in unpacked.iterdir() if entry.name not in (".DS_Store", "__MACOSX")]
    if len(inner) == 1 and inner[0].is_dir() and (inner[0] / "app.json").is_file():
        return inner[0]
    raise RootError("No app.json at the top of what came, nor in a single folder there: it is no app")


def _contained(skill: Path) -> None:
    """A link in a skill may point only inside it."""
    base = skill.resolve()
    for link in (path for path in skill.rglob("*") if path.is_symlink()):
        if not link.resolve().is_relative_to(base):
            raise RootError(f"{link.relative_to(skill)} links out of the skill, to {os.readlink(link)}")


def source_of(args) -> str:
    """Where a skill comes from, as a command was told: bare, as --from or as --git, which takes only a repository."""
    if args.git and not is_git(args.git):
        raise RootError(f"{args.git} is no address of a Git repository (https://…, ssh://…, git@…)")
    found = [given for given in (args.source, args.given, args.git) if given]
    if len(found) != 1:
        raise RootError("Name the skill once: a folder, a .zip file or the address of a Git repository")
    return found[0]


def staged(root: Root, source: str, at: Path) -> Path:
    """What the source brings, as a folder below 'at' that holds a checked skill. Nothing of the root changes."""
    taken = at / "taken"
    if is_git(source):
        _cloned(source, at)
        unpacked = at / "repo"
    else:
        path = Path(source).expanduser().resolve()
        if path.is_file() and path.suffix.lower() == ".zip":
            unpacked = at / "zip"
            unpacked.mkdir()
            _unzipped(path, unpacked)
        elif path.is_dir():
            unpacked = path
        else:
            raise RootError(f"{source} is neither a folder, a ZIP file nor a Git repository")
    top = _top(unpacked)
    try:
        shutil.copytree(top, taken, symlinks=True, ignore=LEFT_OUT)
    except shutil.Error as error:
        raise RootError(f"The skill could not be copied: {error}") from None
    _contained(taken)
    try:
        app = load(taken)
    except HostError as error:
        raise RootError(f"It cannot be an app: {error}") from None
    if not NAME.fullmatch(app.name):
        raise RootError(f"Its name '{app.name}' is invalid: lower case letters, digits and hyphens")
    return taken


def placed(root: Root, taken: Path, name: str) -> str:
    """The staged skill becomes <root>/_skills/<name>; a folder that is there is replaced as a whole. Returns the
    folder as efex.json keeps it."""
    skills = folder(root)
    skills.mkdir(parents=True, exist_ok=True)
    target = skills / name
    held = Path(tempfile.mkdtemp(prefix=f".{name}-", dir=skills))
    shutil.move(str(taken), held / "skill")  # onto the same disk first, so what follows is a rename
    if target.exists():
        target.rename(held / "old")
    (held / "skill").rename(target)
    shutil.rmtree(held, ignore_errors=True)
    return f"{FOLDER}/{name}"


def brings(skill: Path) -> dict:
    """What a person decides on before a skill comes in: who it is and what it may do beside its pages."""
    app = load(skill)
    return {"name": app.name, "title": app.title, "description": app.extra.get("description", ""),
            "commands": sorted(app.commands), "workers": [" ".join(command) for command in app.workers.values()], "webhooks": [hook.pattern for hook in app.webhooks],
            "connect": list(app.connect), "secrets": sorted(app.secrets), "events": sorted(app.event_types),
            "delegates": app.delegates, "tools": list(app.tools)}


def outside(root: Root, skill: str) -> bool:
    """A folder of a skill as efex.json keeps it that does not lie in <root>/_skills."""
    path = (root.folder / Path(skill).expanduser()).resolve()
    return path.parent != folder(root).resolve()
