"""Writing a skill for a workspace: 'new-skill' puts a small one that runs into a folder, with everything a
workspace asks of it (templates/skill), and 'skill-check' tries a skill out in an empty folder and says what a
workspace would stumble over."""
from __future__ import annotations

import json
import re
import shutil
import tempfile
from dataclasses import asdict
from pathlib import Path

import skills
from findings import BAD, GOOD, OPEN, Finding, ended, shown
from host import Cli, HostError, load
from host.finding import found as searched
from host.routes import fill
from host.subagents import stale, subagents
from host.widgets import shaped
from root import NAME, Root, RootError

TEMPLATE = Path(__file__).resolve().parent.parent / "templates" / "skill"
WORDS = ("name", "title", "description", "ENV")  # what is filled in for {{…}} in the files of the template
PLAIN = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss", "ı": "i", "ş": "s", "ğ": "g", "ç": "c", "é": "e", "è": "e"})
MOST_SAID = 300
HEAD = re.compile(r"\A---\n(.*?)\n---\n", re.S)


def named(title: str) -> str:
    """'Reading list' is 'reading-list': lower case, as the name of an app has to be."""
    name = re.sub(r"[^a-z0-9]+", "-", title.strip().lower().translate(PLAIN)).strip("-")[:31].strip("-")
    if not NAME.fullmatch(name):
        raise RootError(f"No name can be made from '{title}'. Give one with --name: lower case letters, digits and hyphens")
    return name


def written(folder: Path, name: str, title: str, description: str) -> Path:
    if folder.exists() and (not folder.is_dir() or any(folder.iterdir())):
        raise RootError(f"{folder} is there already and not empty. Name another folder with --to")
    if any(sign in text for text in (title, description) for sign in '"\\\n`${}<'):
        raise RootError('The title and the description are written into code: leave out " \\ ` $ { } < and line breaks')
    values = dict(zip(WORDS, (name, title, description, name.upper().replace("-", "_"))))
    shutil.copytree(TEMPLATE, folder, dirs_exist_ok=True, ignore=skills.LEFT_OUT)
    for file in (path for path in folder.rglob("*") if path.is_file()):
        text = file.read_text(encoding="utf-8")
        for word, value in values.items():
            text = text.replace("{{" + word + "}}", value)
        file.write_text(text, encoding="utf-8")
    (folder / "scripts" / "skill.py").rename(folder / "scripts" / f"{name}.py")
    return folder


def new_skill(root: Root, args) -> None:
    title = " ".join(args.title.split())
    name = args.name or named(title)
    if not NAME.fullmatch(name):
        raise RootError(f"'{name}' is no name for a skill: lower case letters, digits and hyphens")
    folder = written((args.to or Path(name)).expanduser().resolve(), name, title, " ".join(args.description.split()) or f"Entries of {title}, open and done.")
    print(f"The skill '{name}' lies in {folder}. It runs as it is; change it into what you need.\n\n"
          f"  Its tests:           python3 -m unittest discover -s {folder}/tests\n"
          f"  Is it an app:        efex skill-check {folder}\n"
          f"  Into the workspace:  efex --root <workspace> add {folder}\n"
          f"  After a change:      efex --root <workspace> update {folder}\n\n"
          "What each field of app.json means stands in host/README.md of efex.")


class Trial:
    """A skill tried out with a working directory of its own, which is empty and gone afterwards."""

    def __init__(self, skill: Path, at: Path) -> None:
        self.app, self.skill = load(skill), skill
        self.workdir, self.copy = at / "store", at / "copy"
        self.workdir.mkdir()
        self.copy.mkdir()
        self.cli = Cli(self.app, self.workdir)

    def begun(self) -> None:
        """Sets the store up as a person would who opens the app for the first time: with what the contract names under
        'setup', the first of every choice; else with 'init', where the page has such a command."""
        setup = self.app.extra.get("setup") or {}
        run = setup.get("run") or (["init"] if "init" in self.app.commands else [])
        if run:
            answers = {name: str((question.get("choices") or [""])[0]) for name, question in (setup.get("ask") or {}).items()}
            done = self.called(tuple(run), answers)
            if done.returncode:
                raise HostError(f"'{run[0]}' failed: {(done.stderr or done.stdout).strip()[-MOST_SAID:]}")

    def called(self, args: tuple, values: dict | None = None):
        return self.cli.call(fill(args, values or {}))

    def json(self, args: tuple, values: dict | None = None) -> dict:
        """What a reading command prints. One that ends with an error has said why; one that prints no JSON is broken."""
        done = self.called(args, values)
        if done.returncode:
            raise HostError((done.stderr or done.stdout).strip()[-MOST_SAID:] or f"exit code {done.returncode}")
        try:
            return json.loads(done.stdout)
        except ValueError:
            raise RootError(f"'{args[0]}' prints no JSON, but: {done.stdout.strip()[:80] or 'nothing'}") from None


def _guide(trial: Trial) -> Finding:
    file = trial.skill / "SKILL.md"
    head = HEAD.match(file.read_text(encoding="utf-8")) if file.is_file() else None
    if not head:
        return Finding("SKILL.md", BAD, "missing, or without a head between two lines of ---", "An agent reads it before it works: name and description in the head, below it the rules")
    lines = dict(line.split(":", 1) for line in head[1].splitlines() if re.match(r"\w+:", line))
    if lines.get("name", "").strip() != trial.app.name or not lines.get("description", "").strip():
        return Finding("SKILL.md", BAD, f"its head needs 'name: {trial.app.name}' and a description", "The description says when an agent is to use the skill")
    return Finding("SKILL.md", GOOD, "says who it is and when to use it")


def _page(trial: Trial) -> Finding:
    module = (trial.app.extra.get("frontend") or {}).get("module", "")
    if not (trial.app.static / "index.html").is_file():
        return Finding("Page", BAD, f"no index.html in {trial.app.static.name}/", "It is shown when the app is opened alone")
    if not module or not (trial.app.static / module).is_file():
        return Finding("Page", BAD, f"'frontend.module' names no file: {module or 'nothing'}", "The workspace mounts the app from it: export function mount(target, host)")
    image = trial.app.extra.get("image", "")
    if image and not (trial.app.static / image).is_file():
        return Finding("Page", BAD, f"the picture of its tile is missing: {image}")
    return Finding("Page", GOOD if image else OPEN, "it opens alone and in a workspace", "" if image else "'image' in app.json names a square picture for its tile, below 'static'")


def _routes(trial: Trial) -> Finding:
    """Every address that reads and needs no value. In an empty folder one may say that nothing is there yet."""
    plain = [route for route in trial.app.routes if route.method == "get" and route.kind == "run" and "{" not in route.pattern]
    refused = []
    for route in plain:
        try:
            trial.json(route.args)
        except HostError:
            refused.append(route.pattern)
    if len(refused) == len(plain) and plain:
        return Finding("Routes", OPEN, "none answers in an empty folder", "One has to say that nothing is there yet, so the page can offer to begin")
    waiting = f"; {', '.join(refused)} wait for the first use" if refused else ""
    return Finding("Routes", GOOD, f"{len(plain) - len(refused)} answer in an empty folder{waiting}")


def _begins(trial: Trial) -> Finding:
    trial.begun()
    return Finding("First use", GOOD, "the store is set up")


def _check(trial: Trial) -> Finding:
    if not trial.app.check:
        return Finding("Check", OPEN, "none", "'check' in app.json names a command that finds what an agent left undone")
    done = trial.called(trial.app.check)
    if done.returncode not in (0, 1):
        return Finding("Check", BAD, f"ends with {done.returncode}: {(done.stderr or done.stdout).strip()[-MOST_SAID:]}", "0: nothing is open. 1: each line says what is")
    return Finding("Check", GOOD, "runs")


def _events(trial: Trial) -> Finding:
    if not trial.app.events_read:
        return Finding("Events", OPEN, "none", "'events' in app.json lets automations start when something happens in the app")
    told = trial.json(trial.app.events_read)
    if not isinstance(told.get("events"), list) or "cursor" not in told:
        return Finding("Events", BAD, "the command prints no 'events' and 'cursor'", '{"events": [...], "cursor": <the number of the last one>}')
    return Finding("Events", GOOD, ", ".join(sorted(trial.app.event_types)))


def _views(trial: Trial) -> Finding:
    """The widgets and the search: what the workspace shows of the app outside its page."""
    for widget in trial.app.widgets:
        shaped(widget.template, trial.json(widget.run))
    if not trial.app.search:
        return Finding("Search", OPEN, "none", "'search' in app.json lets ⌘K find what the app holds")
    searched(trial.app, trial.cli, "a word nobody wrote")
    return Finding("Search", GOOD, f"answers, and so do {len(trial.app.widgets)} widgets" if trial.app.widgets else "answers")


def _backup(trial: Trial) -> Finding:
    if not trial.app.backup_save:
        return Finding("Backup", OPEN, "none: the data of the app is in no backup of the workspace", "'backup' in app.json names the commands 'save' and 'restore'")
    values = {"folder": str(trial.copy)}
    for what, args in (("save", trial.app.backup_save), ("restore", trial.app.backup_restore)):
        done = trial.called(args, values)
        if done.returncode:
            return Finding("Backup", BAD, f"'{what}' failed: {(done.stderr or done.stdout).strip()[-MOST_SAID:]}", "Its data would be missing in every backup of the workspace")
    return Finding("Backup", GOOD, "a copy is written and brought back")


def _helpers(trial: Trial) -> Finding:
    if not trial.app.subagents:
        return Finding("Subagents", GOOD, "none")
    names = sorted(subagents(trial.skill, trial.app.subagents))
    if stale(trial.skill / trial.app.subagents):
        return Finding("Subagents", BAD, "the forms for Codex are older than their Markdown", f"In the folder of efex: python3 -m host.forms {trial.skill / trial.app.subagents}")
    return Finding("Subagents", GOOD, ", ".join(names))


def _papers(trial: Trial) -> Finding:
    missing = [name for name, there in (("tests", (trial.skill / "tests").is_dir()), ("README.md", (trial.skill / "README.md").is_file()),
                                        ("LICENSE", any(trial.skill.glob("LICEN[SC]E*")))) if not there]
    if missing:
        return Finding("For others", OPEN, f"missing: {', '.join(missing)}", "Needed before you give the skill to anybody: without a licence nobody may use it")
    return Finding("For others", GOOD, "tests, README and licence are there")


LOOKS = {"SKILL.md": _guide, "Page": _page, "Routes": _routes, "First use": _begins, "Check": _check, "Events": _events, "Search": _views, "Backup": _backup,
         "Subagents": _helpers, "For others": _papers}


def looked(root: Root, source: str) -> list[Finding]:
    """The skill as a workspace would take it in, tried out. What it does happens in a folder that is removed."""
    with tempfile.TemporaryDirectory(prefix="efex-check-") as at:
        try:
            trial = Trial(skills.staged(root, source, Path(at)), Path(at))
        except RootError as error:
            return [Finding("app.json", BAD, str(error), "What each field means stands in host/README.md of efex")]
        found = [Finding("app.json", GOOD, f"{trial.app.name}: {len(trial.app.routes)} routes, {len(trial.app.commands)} commands for its page")]
        for what, look in LOOKS.items():
            try:
                found.append(look(trial))
            except (RootError, HostError, OSError, ValueError, AttributeError) as error:
                found.append(Finding(what, BAD, str(error)))
        return found


def skill_check(root: Root, args) -> None:
    found = looked(root, args.source)
    if args.json:
        print(json.dumps({"findings": [asdict(one) for one in found]}, ensure_ascii=False, indent=2))
    else:
        shown(found)
    ended(found)


def _new_options(p) -> None:
    p.add_argument("title", help="what people read on its tile, e.g. \"Reading list\"")
    p.add_argument("--name", help="its name in lower case, default made from the title")
    p.add_argument("--description", default="", help="one sentence: what it is for. People and agents choose by it")
    p.add_argument("--to", type=Path, help="the folder it is written into, default its name in the current folder")


def _check_options(p) -> None:
    p.add_argument("source", help="the skill: a folder, a .zip file or the address of a Git repository. Its commands are run, in an empty folder")
    p.add_argument("--json", action="store_true", help="say it as JSON, for a program")


GUIDE = {
    "new-skill": ("write a small skill that runs, with page, commands, tests, events, search and backup, to be changed into your own", 'new-skill "Reading list"', new_skill),
    "skill-check": ("try a skill out in an empty folder and say what a workspace would stumble over. Exit code 1 if something does not work", "skill-check ./reading-list", skill_check),
}
OPTIONS = {"new-skill": _new_options, "skill-check": _check_options}
