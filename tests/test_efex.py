"""efex: a root composes skills by their contracts; a task is handed to an app and its answer comes back."""
import contextlib
import io
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "scripts"))

import efex  # noqa: E402
import delegate  # noqa: E402
from delegate import report  # noqa: E402
from host import load  # noqa: E402
from root import Root, RootError  # noqa: E402

SCRIPT = '''import sys
sys.exit(1) if "check" in sys.argv and "--broken" in open(__file__).read().split("#")[-1] else print("ok")
#
'''
CONTRACT = {"name": "notes", "title": "Notes", "description": "Keeps notes.", "cli": ["python", "notes.py"],
            "workdir": {"option": "--dir"}, "static": "pages", "frontend": {"module": "js/app.js"},
            "check": {"run": ["check"], "lines": ".", "advice": "Fix it."}}


class EfexBase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root, self.skill = Path(tmp.name).resolve() / "root", Path(tmp.name).resolve() / "notes-skill"
        self.skill.mkdir()
        (self.skill / "notes.py").write_text(SCRIPT)
        (self.skill / "app.json").write_text(json.dumps(CONTRACT))

    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            try:
                code = efex.main(["--root", str(self.root), *args])
            except SystemExit as stop:
                code = stop.code
        return code, out.getvalue(), err.getvalue()


class TestRoot(EfexBase):
    def test_a_command_run_with_another_python_keeps_the_line_the_host_lets_its_agents_run(self):
        import commands
        host, other = self.root.parent / "host-python", self.root.parent / "other-python"
        for python in (host, other):
            python.write_text("")
        self.assertEqual(self.run_cli("init", "--title", "Agency")[0], 0)
        with mock.patch.object(sys, "executable", str(host)):  # the host starts and keeps its Python
            commands.hosted(Root(self.root))
            self.assertEqual(self.run_cli("add", str(self.skill))[0], 0)
        line = f"{host} {HOME / 'scripts' / 'efex.py'} --root {self.root}"
        with mock.patch.object(sys, "executable", str(other)):  # update by hand with python3 of Homebrew
            self.assertEqual(self.run_cli("update", str(self.skill))[0], 0)
        self.assertIn(line, (self.root / "_agent" / "AGENTS.md").read_text())
        for text in ((self.root / "AGENTS.md").read_text(), (self.root / "_agent" / "AGENTS.md").read_text()):
            self.assertNotIn(str(other), text)
        host.unlink()  # the host's Python is gone: the one that runs the command takes its place
        with mock.patch.object(sys, "executable", str(other)):
            self.assertEqual(self.run_cli("update", str(self.skill))[0], 0)
        self.assertIn(f"{other} {HOME / 'scripts' / 'efex.py'}", (self.root / "_agent" / "AGENTS.md").read_text())

    def test_a_workspace_of_the_time_efex_was_called_aios_takes_the_new_name_and_keeps_all_it_had(self):
        import sqlite3
        self.assertEqual(self.run_cli("init", "--title", "Agency")[0], 0)
        self.assertEqual(self.run_cli("add", str(self.skill))[0], 0)
        listed = (self.root / "efex.json").read_text()
        with sqlite3.connect(self.root / "efex.sqlite") as db:
            db.executescript("create table if not exists log (id integer primary key autoincrement, time text not null, app text not null,"
                             " level text not null, source text not null, text text not null, count integer not null default 1,"
                             " first text not null default '');"
                             "insert into log (time, app, level, source, text) values ('t', 'efex', 'info', 'efex', 'started');"
                             "insert into log (time, app, level, source, text) values ('t', 'notes', 'info', 'run', 'ran');")
        for suffix in ("json", "sqlite"):  # as aios left it
            (self.root / f"efex.{suffix}").rename(self.root / f"aios.{suffix}")
        (self.root / "aios.log").write_text("before\n")
        for path in (self.root / "AGENTS.md", self.root / "_agent" / "AGENTS.md"):
            path.write_text("\n".join(line.replace("efex", "aios") if line.startswith("<!--") else line
                                       for line in path.read_text().splitlines()) + "\nMine.\n")
        code, _, err = self.run_cli("context")
        self.assertEqual(code, 0, err)
        self.assertIn("was made by aios", err)
        self.assertEqual([path.name for path in sorted(self.root.glob("aios*"))], [])
        self.assertEqual(((self.root / "efex.json").read_text(), (self.root / "efex.log").read_text()), (listed, "before\n"))
        with sqlite3.connect(self.root / "efex.sqlite") as db:
            self.assertEqual(db.execute("select app, source from log order by id").fetchall(), [("efex", "efex"), ("notes", "run")])
        for path in (self.root / "AGENTS.md", self.root / "_agent" / "AGENTS.md"):
            text = path.read_text()
            marks = [line for line in text.splitlines() if line.startswith(("<!-- efex:", "<!-- /efex:"))]
            names = [line.split(":")[1].split()[0] for line in marks]  # each block once: its start and its end
            self.assertEqual((len(marks) > 0, len(set(marks)) == len(marks), "<!-- aios:" in text, "<!-- /aios:" in text, "Mine." in text,
                              all("aios" not in line for line in marks), all(names.count(name) == 2 for name in names)),
                             (True, True, False, False, True, True, True))
        self.assertNotIn("was made by aios", self.run_cli("context")[2])  # once

    def test_init_writes_the_root_and_the_files_for_agents(self):
        self.assertEqual(self.run_cli("init", "--title", "Agency")[0], 0)
        self.assertEqual(json.loads((self.root / "efex.json").read_text()), {"title": "Agency", "apps": [], "automations": [], "setup": {"open": True}})
        self.assertIn("# Agency", (self.root / "AGENTS.md").read_text())
        for folder in (self.root, self.root / "_agent"):
            self.assertEqual(((folder / "CLAUDE.md").is_symlink(), (folder / "CLAUDE.md").read_text()), (True, (folder / "AGENTS.md").read_text()))
        shared, own = (self.root / "AGENTS.md").read_text(), (self.root / "_agent" / "AGENTS.md").read_text()
        self.assertEqual(("## Context" in shared, "## Working here" in shared, "efex:apps" in shared), (True, False, False))
        self.assertEqual(("## Working here" in own, "efex:apps" in own, "## Flows between apps" in own), (True, True, False))
        # the agent's instructions are there before any host started, and the file names one command line
        self.assertEqual((own.count("<!-- host:instructions"), own.count("# The agent of this workspace")), (1, 1))
        self.assertEqual({line.split(" ask <app>")[0].strip(" `") for line in own.splitlines() if " ask <app> " in line and "scripts/efex.py" in line},
                         {f"{sys.executable} {HOME / 'scripts' / 'efex.py'} --root {self.root}"})
        self.assertNotIn("python3 ", own.split("## Working here")[1])  # what is added below repeats no command line
        self.assertEqual(self.run_cli("init")[0], 2)

    def test_add_takes_the_name_from_the_contract_and_keeps_the_folder_relative(self):
        self.run_cli("init")
        self.assertEqual(self.run_cli("add", str(self.skill), "my-notes")[0], 0)
        self.assertEqual(json.loads((self.root / "efex.json").read_text())["apps"],
                         [{"name": "notes", "skill": "_skills/notes", "workdir": "my-notes"}])
        self.assertTrue((self.root / "_skills" / "notes" / "notes.py").is_file())  # a copy: the folder it came from may go
        self.assertTrue((self.root / "my-notes").is_dir())
        self.assertIn("| `notes` | Notes | Keeps notes. | `my-notes` |", (self.root / "_agent" / "AGENTS.md").read_text())
        self.assertNotIn("`notes`", (self.root / "AGENTS.md").read_text())

    def test_what_the_user_wrote_in_agents_md_stays(self):
        self.run_cli("init")
        path = self.root / "_agent" / "AGENTS.md"
        path.write_text(path.read_text() + "\n## Mine\n\n1. Notes first, then the letter.\n")
        self.run_cli("add", str(self.skill), "a")
        self.run_cli("clone", "notes", "--title", "Second", "--purpose", "The other.", "--original-purpose", "The one.")
        text = path.read_text()
        self.assertIn("1. Notes first, then the letter.", text)
        self.assertEqual((text.count("| `notes` |"), text.count("| `second` | Second |")), (1, 1))
        self.assertTrue((self.root / "_skills" / "notes").is_dir())
        self.run_cli("remove", "notes")
        self.assertEqual((path.read_text().count("| `notes` |"), (self.root / "a").is_dir()), (0, True))

    def test_a_folder_without_a_contract_and_a_second_app_of_one_name_are_refused(self):
        self.run_cli("init")
        self.assertIn("it is no app", self.run_cli("add", str(self.root), "x")[2])
        self.run_cli("add", str(self.skill), "a")
        self.assertIn("with 'clone'", self.run_cli("add", str(self.skill), "b")[2])
        other = self.skill.parent / "other"
        other.mkdir()
        (other / "app.json").write_text(json.dumps({**CONTRACT, "name": "other"}))
        self.assertIn("--name", self.run_cli("add", str(other), "b", "--name", "notes")[2])
        self.assertEqual((self.root / "_skills" / "other").exists(), False)  # nothing comes in when the app is refused
        self.assertIn("No app 'other'", self.run_cli("ask", "other", "Do it")[2])
        self.assertIn("taken by the host's own addresses", self.run_cli("add", str(other), "b", "--name", "api")[2])
        self.assertEqual((self.root / "_skills" / "api").exists(), False)  # its place on the dashboard would be /api/

    def test_context_and_view_describe_the_apps(self):
        self.run_cli("init")
        self.run_cli("add", str(self.skill), "a")
        self.assertIn("- notes: Notes. Keeps notes.", self.run_cli("context")[1])
        app = json.loads(self.run_cli("view", "apps")[1])["apps"][0]
        self.assertEqual((app["base"], app["module"], app["title"]), ("apps/notes/", "js/app.js", "Notes"))

    def test_an_automation_is_an_event_a_prompt_and_a_mode(self):
        contract = {**CONTRACT, "events": {"types": {"note.added": {"title": {"en": "Note added", "de": "Notiz hinzugefügt"}, "args": {"title": "text"}}}}}
        (self.skill / "app.json").write_text(json.dumps(contract))
        self.run_cli("init")
        self.run_cli("add", str(self.skill), "a")
        for _ in range(2):
            self.assertEqual(self.run_cli("automation-add", "--on", "notes:note.added", "--prompt", "File {title}", "--mode", "auto")[0], 0)
        stored = json.loads((self.root / "efex.json").read_text())["automations"]
        self.assertEqual([(entry["name"], entry["mode"]) for entry in stored], [("notes-note-added", "auto"), ("notes-note-added-2", "auto")])
        self.assertEqual(self.run_cli("automation-add", "--name", "by-codex", "--on", "notes:note.added", "--prompt", "File", "--agent", "codex", "--model", "gpt-6")[0], 0)
        kept = json.loads((self.root / "efex.json").read_text())["automations"]
        self.assertEqual([(entry["agent"], entry["model"]) for entry in kept], [("auto", ""), ("auto", ""), ("codex", "gpt-6")])
        code, _, err = self.run_cli("automation-add", "--on", "notes:note.added", "--prompt", "File", "--model", "gpt-6")
        self.assertEqual((code, "needs the agent" in err), (2, True))  # a model belongs to an agent
        self.run_cli("automation-remove", "by-codex")
        self.assertIn("notes:note.added (Note added)", self.run_cli("automations")[1])
        view = json.loads(self.run_cli("view", "inbox")[1])
        self.assertEqual((view["apps"], view["types"]["notes:note.added"]["title"]["de"]), ({"notes": "Notes"}, "Notiz hinzugefügt"))

    def test_view_answers_for_a_folder_that_is_no_root_yet(self):
        self.assertEqual(json.loads(self.run_cli("view", "apps")[1])["initialized"], False)

    def test_whoever_used_one_app_looks_at_that_one_alone(self):
        self.run_cli("init")
        self.run_cli("add", str(self.skill), "a")
        self.assertEqual(self.run_cli("check", "notes")[:2], (0, "notes: ok\n"))
        self.assertEqual(self.run_cli("check", "context")[:2], (0, "context: ok\n"))
        self.assertEqual(self.run_cli("note-check")[:2], (0, "context: ok\n"))  # the context, and no app
        for title in ("Alone", "Other"):
            self.run_cli("note-add", "--title", title, "--text", "x")
        code, out, _ = self.run_cli("note-check")
        self.assertEqual((code, "notes:" in out, "NOTE Alone" in out), (1, False, True))
        self.assertEqual(self.run_cli("check", "context")[1], out)
        code, _, err = self.run_cli("check", "nothing")
        self.assertEqual((code, "No app 'nothing'. Known: context, notes" in err), (2, True))

    def test_check_runs_the_check_of_every_app(self):
        self.run_cli("init")
        self.run_cli("add", str(self.skill), "a")
        self.assertEqual(self.run_cli("check")[:2], (0, "context: ok\nnotes: ok\n"))
        (self.root / "_skills" / "notes" / "notes.py").write_text(SCRIPT.replace("#\n", "# --broken\n").replace("sys.exit(1)", "(print('line 3 is wrong'), sys.exit(1))"))
        code, out, _ = self.run_cli("check")
        self.assertEqual((code, "notes: open" in out, "line 3 is wrong" in out), (1, True, True))

    def test_efex_names_no_skill(self):
        """A workspace composes skills it does not know: no rule, help text or page of efex names one of them."""
        files = [*HOME.glob("references/*.md"), *HOME.glob("lib/*.py"), *HOME.glob("scripts/*.py"), *HOME.glob("host/*.py"), *HOME.glob("host/*.md"),
                 *HOME.glob("web/static/js/**/*.js"), HOME / "app.json", HOME / "README.md"]
        named = [file.name for file in files if re.search(r"\b(crm|kanban|kommunikation)\b", file.read_text(encoding="utf-8"), re.IGNORECASE)]
        self.assertEqual(named, [])

    def test_efex_fulfils_its_own_contract(self):
        app = load(HOME)
        self.assertEqual((app.name, app.delegates, (app.static / "js" / "app.js").is_file()), ("efex", True, True))
        for name, (_, example, _) in efex.GUIDE.items():
            self.assertTrue(example.startswith(name), name)


class TestReport(unittest.TestCase):
    def told(self, events):
        out, progress = io.StringIO(), io.StringIO()
        return report(iter(events), out, progress), out.getvalue(), progress.getvalue()

    def test_the_answer_is_printed_and_the_steps_go_beside_it(self):
        code, out, progress = self.told([{"kind": "tool", "text": "crm show"}, {"kind": "text", "text": "Done: "},
                                         {"kind": "text", "text": "entry 3."}, {"kind": "done", "text": ""}])
        self.assertEqual((code, out, progress), (0, "Done: entry 3.\n", "· crm show\n"))

    def test_open_work_and_a_refused_question_are_part_of_the_answer(self):
        code, out, _ = self.told([{"kind": "ask", "text": "rm x", "id": "r1"}, {"kind": "text", "text": "Stopped."},
                                  {"kind": "gate", "text": "ERROR a", "id": "open"}])
        self.assertEqual(code, 0)
        self.assertIn("the user did not allow it in the inbox: rm x", out)
        self.assertIn("still reports open work:\nERROR a", out)

    def test_an_error_without_an_answer_fails(self):
        code, out, progress = self.told([{"kind": "error", "text": "not logged in"}])
        self.assertEqual((code, out, progress), (1, "(the agent gave no answer)\n", "Error: not logged in\n"))

    def test_a_caller_that_stopped_reading_breaks_nothing(self):
        """The agent that asked cut the output short or gave up waiting: the app's agent is heard to the end."""
        class Closed(io.StringIO):
            def write(self, text):
                raise BrokenPipeError(32, "Broken pipe")
        seen = []
        events = ({"kind": kind, "text": text} for kind, text in (("tool", "Bash: crm note"), ("text", "Written."), ("tool", "Bash: crm check")))
        heard = (seen.append(event["kind"]) or event for event in events)
        self.assertEqual(report(heard, Closed(), Closed()), 0)
        self.assertEqual(seen, ["tool", "text", "tool"])

    def test_an_answer_says_how_to_go_on_with_the_conversation(self):
        out = io.StringIO()
        report(iter([{"kind": "text", "text": "Which customer?"}]), out, io.StringIO(), open_talk="[go on: ask crm --talk ab12cd]")
        self.assertEqual(out.getvalue(), "Which customer?\n\n[go on: ask crm --talk ab12cd]\n")


class FakeStream:
    def __init__(self, lines):
        self.lines = lines

    def __enter__(self):
        return iter(self.lines)

    def __exit__(self, *exc):
        return False

    def close(self):
        pass


class TestTalk(unittest.TestCase):
    """A conversation with an app's agent stays open, so the agent may ask back."""

    def setUp(self):
        self.calls = []
        said = [b'data: {"kind": "text", "text": "Which customer?"}\n', b"\n", b'data: {"kind": "done", "text": ""}\n']
        patched = mock.patch.object(delegate, "_post", lambda url, token, body: self.calls.append((url, body)) or FakeStream(said))
        patched.start()
        self.addCleanup(patched.stop)

    def test_the_conversation_is_named_and_not_ended(self):
        events = list(delegate._through_host(None, "http://h", "key", "crm", "Note for Brandt", "auto", "ab12cd34"))
        self.assertEqual([event["text"] for event in events], ["Which customer?", ""])
        self.assertEqual(self.calls, [("http://h/apps/crm/api/chat", {"agent": "auto", "message": "Note for Brandt", "chat": "ask-ab12cd34", "for": ""})])

    def test_going_on_needs_a_running_host_and_a_name_ask_gave(self):
        self.assertEqual(delegate._talk("ab12cd34", True), "ab12cd34")
        self.assertRegex(delegate._talk(None, True), "^[a-z0-9]{10}$")
        self.assertRaises(RootError, delegate._talk, "ab12cd34", False)
        self.assertRaises(RootError, delegate._talk, "../x", True)


if __name__ == "__main__":
    unittest.main()
