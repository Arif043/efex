"""The working directory of the operating system: a folder that composes skills.

<root>/aios.json lists the apps: which skill, working in which folder. Nothing else of the root is
state of this skill; AGENTS.md beside it is text for agents and people."""
from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from pathlib import Path

FILE = "aios.json"
NAME = re.compile(r"[a-z][a-z0-9-]{0,30}")


class RootError(Exception):
    """Something the caller can fix. Its text is shown as it is."""


@dataclass(frozen=True)
class Mount:
    """One app of the root: a skill and the folder it works in."""
    name: str
    skill: str     # folder of the skill, as given: absolute or beginning with ~
    workdir: str   # the skill's working directory, relative to the root or absolute

    def __post_init__(self) -> None:
        if not NAME.fullmatch(self.name):
            raise RootError(f"App name '{self.name}' invalid: lower case letters, digits and hyphens")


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

    def save(self, title: str, mounts: list[Mount], automations: list[dict] | None = None) -> None:
        """automations: None keeps what is there."""
        self.folder.mkdir(parents=True, exist_ok=True)
        kept = self.automations() if automations is None and self.exists() else automations or []
        data = {"title": title, "apps": [asdict(mount) for mount in mounts], "automations": kept}
        (self.folder / FILE).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def skill_of(self, mount: Mount) -> Path:
        return Path(mount.skill).expanduser().resolve()

    def workdir_of(self, mount: Mount) -> Path:
        return (self.folder / Path(mount.workdir).expanduser()).resolve()
