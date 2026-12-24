"""The working directory of the operating system: a folder that composes skills.

<root>/efex.json lists the apps: which skill, working in which folder, and for an app that stands beside
another of the same skill what it is called and what it is for. It also keeps the automations, when the
agent may call and which voice it has. Nothing else of the root is
state of efex; AGENTS.md beside it is text for agents and people."""
from __future__ import annotations

import json
import os
import re
from dataclasses import asdict, dataclass
from pathlib import Path

FILE = "efex.json"
FOLDER = "_skills"  # the skills of the root, one folder each (skills.py): nothing outside it is served
MARKERS = (FILE,)  # what marks a root for an agent that looks for the folder its instructions begin in
NAME = re.compile(r"[a-z][a-z0-9-]{0,30}")
# The first parts of the host's own addresses: an app's name is the first part of its place on the dashboard
# (/<name>/…), so it must not be one of them (web/static/js/router.js keeps the same list).
RESERVED = ("api", "apps", "auth", "changes", "health", "hooks", "img", "js", "kit", "login", "processes", "spotlight", "ui")


class RootError(Exception):
    """Something the caller can fix. Its text is shown as it is."""


@dataclass(frozen=True)
class Mount:
    """One app of the root: a skill and the folder it works in."""
    name: str
    skill: str     # folder of the skill, relative to the root: _skills/<name>
    workdir: str   # the skill's working directory, relative to the root or absolute
    title: str = ""    # what people read on its tile; empty: the title of the skill
    purpose: str = ""  # one sentence: what this app is for, beside others of the same skill

    def __post_init__(self) -> None:
        if not NAME.fullmatch(self.name):
            raise RootError(f"App name '{self.name}' invalid: lower case letters, digits and hyphens")
        if self.name in RESERVED:
            raise RootError(f"App name '{self.name}' is taken by the host's own addresses: {', '.join(RESERVED)}")

    def stored(self) -> dict:
        """As the file keeps it: what is empty is left out."""
        return {key: value for key, value in asdict(self).items() if value}


class Root:
    def __init__(self, folder: Path) -> None:
        self.folder = folder

    def exists(self) -> bool:
        return (self.folder / FILE).is_file()

    def _data(self) -> dict:
        if not self.exists():
            raise RootError(f"No root in {self.folder}. Run 'init' first.")
        try:
            return json.loads((self.folder / FILE).read_text(encoding="utf-8"))
        except ValueError as error:
            raise RootError(f"{self.folder / FILE} is not readable JSON ({error})") from None

    def title(self) -> str:
        return str(self._data().get("title") or self.folder.name)

    def mounts(self) -> list[Mount]:
        return [Mount(**entry) for entry in self._data().get("apps", [])]

    def mount(self, name: str) -> Mount:
        found = next((mount for mount in self.mounts() if mount.name == name), None)
        if found is None:
            known = ", ".join(mount.name for mount in self.mounts()) or "none"
            raise RootError(f"No app '{name}' in this root (apps: {known})")
        return found

    def automations(self) -> list[dict]:
        """As stored: name, on, prompt, mode, when. automations.py gives them meaning."""
        return list(self._data().get("automations", []))

    def setting(self, name: str) -> dict:
        """One of the settings kept beside the apps, as stored: "calls" (calls.py), "voice" (voices.py), "host" (commands.hosted)."""
        return dict(self._data().get(name, {}))

    def _write(self, data: dict) -> None:
        """Written beside and then put in place: a command that reads at the same moment finds the old file or
        the new one, never half of one."""
        self.folder.mkdir(parents=True, exist_ok=True)
        held = self.folder / f".{FILE}.{os.getpid()}"
        held.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(held, self.folder / FILE)

    def save(self, title: str, mounts: list[Mount], automations: list[dict] | None = None) -> None:
        """automations: None keeps what is there."""
        before = self._data() if self.exists() else {}
        kept = before.get("automations", []) if automations is None else automations
        self._write({**before, "title": title, "apps": [mount.stored() for mount in mounts], "automations": kept})

    def take(self, saved: dict) -> None:
        """Takes what a backup kept beside the apps: the title, the automations and the settings. The apps and
        what the host keeps here (its Python) stay as they are now: a list of before may name skills that are gone."""
        now = self._data()
        stay = {key: now[key] for key in ("apps", "host") if key in now}
        self._write({**{key: value for key, value in saved.items() if key not in ("apps", "host")}, **stay})

    def keep(self, name: str, setting: dict) -> None:
        self._write({**self._data(), name: setting})

    def skill_of(self, mount: Mount) -> Path:
        """Only a folder in <root>/_skills: a root serves no skill that lies outside it."""
        found = (self.folder / Path(mount.skill).expanduser()).resolve()
        if found.parent != (self.folder / FOLDER).resolve():
            raise RootError(f"The skill of '{mount.name}' lies outside {self.folder / FOLDER}: {found}. "
                            f"Take it in with: install {found} --replace")
        return found

    def workdir_of(self, mount: Mount) -> Path:
        return (self.folder / Path(mount.workdir).expanduser()).resolve()
