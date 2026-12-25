"""The host: the contract of an app, its routes, and an app mounted below a prefix. A tiny skill of its
own stands in, so nothing here knows the CRM."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import json
import tempfile
import time
import unittest
from pathlib import Path

from host.agents.fakes import FakeAgent, FakeProcess

from host.agents import AgentChat, AgentError, Pool
from host import Attachments, Cli, Event, Host, HostError, Mounted, Pump, Subscriber, Transcriber, load
from host.changes import Changes
from host.chat import agent_chat, open_work
from host.agents import codex_roles
from host.subagents import lent, stale, subagents, write_forms
from host.routes import filled, find

try:
    from host import testing
except ImportError:
    testing = None

SCRIPT = '''import json, sys
args = sys.argv[1:]
if args[2] == "events":
    since = int(args[3].split("=")[1])
    found = [{"id": 1, "type": "note.added", "time": "2026-01-01T10:00:00", "args": {"title": "A", "words": 3}},
             {"id": 2, "type": "note.added", "time": "", "args": {"title": "B", "words": "many"}},
             {"id": 3, "type": "note.burnt", "time": "", "args": {}}]
    print(json.dumps({"events": [e for e in found if e["id"] > since], "cursor": 3})); sys.exit(0)
if args[2] == "files":
    print(json.dumps({"folders": [{"name": "old", "title": "Old notes"}] if args[3] == "--folder=" else [],
                      "files": [{"name": "plan.txt", "title": "Plan", "size": 9, "modified": "2026-01-01"}]})); sys.exit(0)
if args[2] == "file":
    import pathlib
    kept = pathlib.Path(args[1]) / "plan.txt"
    if not kept.exists(): kept.write_text("the plan\\n")
    if args[3] == "--name=clip.mp4": kept = kept.with_name("clip.mp4"); kept.write_bytes(b"0123456789")
    print(json.dumps({"path": str(kept if args[3] in ("--name=plan.txt", "--name=clip.mp4") else kept.with_name("none"))})); sys.exit(0)
if args[2] == "take":
    import pathlib, shutil
    held, folder = pathlib.Path(args[3].split("=", 1)[1]), args[4].split("=", 1)[1]
    kept = pathlib.Path(args[1]) / "taken" / folder / held.name
    kept.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(held, kept)
    print(f"File added: {folder}/{held.name} from {held}"); sys.exit(0)
if args[2] == "due":
    print(json.dumps({"items": [{"title": "Call Anna", "open": "c/1", "secret": "x"}], "more": int(args[3].split("=")[1]), "extra": 1})); sys.exit(0)
if args[2] == "fail":
    print("ERROR broken\\nWARNING minor"); sys.exit(1)
print(json.dumps({"args": args}))
'''
CONTRACT = {"name": "notes", "title": "Notes", "cli": ["python", "notes.py"], "workdir": {"option": "--dir"},
            "static": "pages", "icon": "note",
            "routes": [{"get": "items/{id}", "run": ["show", "{id}", "--last={last=5}"]},
                       {"post": "search", "run": ["find", "--text={text}"]},
                       {"post": "import", "upload": True, "admin": True, "run": ["take", "--from={path}", "--folder={folder=}"]}],
            "commands": ["add"], "files": {"list": ["files", "--folder={folder=}"], "open": ["file", "--name={name}"], "add": ["take", "--from={path}", "--folder={folder=}"]}, "events": {"read": ["events", "--since={cursor=0}"],
                                          "types": {"note.added": {"title": "Note added", "args": {"title": "text", "words": "number"}}}}, "check": {"run": ["fail"], "lines": "^ERROR", "advice": "Fix it."},
            "widgets": [{"name": "due", "template": "list", "run": ["due", "--n={n=3}"]}, {"name": "broken", "template": "number", "run": ["fail"]}]}


def load_from(test, contract):
    """The contract as a host reads it, from a folder of its own."""
    folder = Path(test.enterContext(tempfile.TemporaryDirectory()))
    (folder / "app.json").write_text(json.dumps(contract))
    return load(folder)


class SkillBase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.skill = Path(tmp.name)
        (self.skill / "pages").mkdir()
        (self.skill / "pages" / "index.html").write_text("<p>notes</p>")
        (self.skill / "notes.py").write_text(SCRIPT)
        self.write(CONTRACT)

    def write(self, contract):
        (self.skill / "app.json").write_text(json.dumps(contract))


class TestContract(SkillBase):
    def test_contract_is_read_with_its_routes_and_the_rest_kept(self):
        app = load(self.skill)
        self.assertEqual((app.name, app.title, app.workdir_option, len(app.routes)), ("notes", "Notes", "--dir", 3))
        self.assertEqual((app.routes[0].method, app.routes[0].kind, app.extra), ("get", "run", {"icon": "note"}))

    def test_defects_are_named(self):
        for change, word in (({"name": "Bad Name"}, "name"), ({"cli": []}, "cli"), ({"routes": [{"get": "x"}]}, "Route")):
            self.write({**CONTRACT, **change})
            with self.assertRaisesRegex(HostError, word):
                load(self.skill)

    def test_secrets_are_given_to_every_call_as_they_are_now_and_named_also_while_missing(self):
        self.write({**CONTRACT, "secrets": {"key": {"env": "NOTES_KEY", "title": {"en": "API key", "de": "API-Schlüssel"}}}})
        app, held, seen = load(self.skill), {}, []
        self.assertEqual((app.secrets["key"].env, app.secrets["key"].title["de"]), ("NOTES_KEY", "API-Schlüssel"))
        run = lambda command, **given: seen.append(given["env"]) or type("Done", (), {"returncode": 0, "stdout": "{}", "stderr": ""})()  # noqa: E731
        cli = Cli(app, self.skill, run=run, secrets=lambda name: held.get(name, ""))
        cli.call(["show"])
        held["key"] = "sealed-value"
        cli.call(["show"])
        self.assertEqual([env["NOTES_KEY"] for env in seen], ["", "sealed-value"])
        self.assertNotIn("sealed-value", cli.quoted())
        chat = agent_chat(app, cli, self.skill, Pool(60))
        self.assertEqual(chat._env()["NOTES_KEY"], "sealed-value")  # an agent that starts gets it, never its arguments
        self.assertNotIn("NOTES_KEY", Cli(app, self.skill, run=run).environment())  # without a composer that keeps it: nothing

    def test_a_secret_needs_a_plain_name_and_a_variable(self):
        for bad in ({"Key": {"env": "A"}}, {"key": {"env": "lower"}}, {"key": "A"}, ["key"]):
            self.write({**CONTRACT, "secrets": bad})
            with self.assertRaisesRegex(HostError, "secrets"):
                load(self.skill)

    @unittest.skipUnless(testing, "needs requirements.txt")
    def test_a_page_may_talk_to_the_servers_the_contract_names_and_to_no_other(self):
        from types import SimpleNamespace
        from host.asgi import POLICY, _policy
        plain = SimpleNamespace(mounts={"": SimpleNamespace(app=load(self.skill))})
        self.assertEqual(_policy(plain), POLICY)
        self.write({**CONTRACT, "connect": ["wss://voice.example.com"]})
        named = SimpleNamespace(mounts={"": SimpleNamespace(app=load(self.skill))})
        self.assertTrue(_policy(named).endswith("; connect-src 'self' wss://voice.example.com"))
        for bad in ("*", "https://*.example.com", "wss://voice.example.com/path", "http://example.com"):
            self.write({**CONTRACT, "connect": [bad]})
            with self.assertRaisesRegex(HostError, "connect"):
                load(self.skill)

    def test_instructions_are_a_file_in_the_folder_the_agent_starts_in(self):
        from host.chat import agent_chat
        from host.cli import Cli
        from host.instructions import END, START, placed
        from host.agents import Pool
        self.write({**CONTRACT, "chat": {"instructions": "You keep the notes in {workdir}. Run {call} <command>.", "folder": "_agent"}})
        app = load(self.skill)
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            chat = agent_chat(app, Cli(app, work), work, Pool(), markers=("root.json",))
            home = work / "_agent"
            text = (home / "AGENTS.md").read_text()
            self.assertIn(f"You keep the notes in {work}. Run ", text)
            self.assertEqual(((home / "CLAUDE.md").is_symlink(), (home / "CLAUDE.md").read_text(), chat._cwd), (True, text, home))
            codex = chat._agents["codex"].command("", "")
            self.assertIn('project_root_markers=["root.json"]', codex)
            self.assertIn(f'sandbox_workspace_write.writable_roots=["{work}"]', codex)
            (home / "AGENTS.md").write_text(f"# Mine\n\n{text}\nKept.\n")
            placed(home, "New words.")
            again = (home / "AGENTS.md").read_text()
            self.assertEqual((again.startswith("# Mine"), again.endswith("Kept.\n"), again.count(START), again.count(END)), (True, True, 1, 1))
            self.assertIn("New words.", again)
            self.assertNotIn("You keep the notes", again)

    def test_instructions_go_into_a_file_that_is_there_and_no_folder_leads_out(self):
        from host.instructions import placed
        with tempfile.TemporaryDirectory() as folder:
            mine = Path(folder) / "CLAUDE.md"
            mine.write_text("# Reels\n")
            self.assertEqual(placed(Path(folder), "Told."), mine)
            self.assertEqual(((Path(folder) / "AGENTS.md").is_symlink(), mine.read_text().endswith("# Reels\n")), (True, True))
        for bad in ("../up", "a/b", ""):
            self.write({**CONTRACT, "chat": {"folder": bad}})
            if bad:
                with self.assertRaisesRegex(HostError, "chat.folder"):
                    load(self.skill)
            else:
                self.assertEqual(load(self.skill).agent_folder, "")

    def test_route_values_fill_the_command(self):
        route, values = find(load(self.skill), "get", "items/n-1")
        self.assertEqual(filled(route, {**values, "last": "9"}), ["show", "n-1", "--last=9"])
        self.assertEqual(filled(route, values), ["show", "n-1", "--last=5"])
        self.assertIsNone(find(load(self.skill), "post", "items/n-1"))

    def test_a_value_never_becomes_an_option_or_a_path(self):
        app = load(self.skill)
        route, _ = find(app, "get", "items/x")
        for bad in ("--force", "../x", ""):
            with self.assertRaises(HostError):
                filled(route, {"id": bad})
        search, _ = find(app, "post", "search")
        self.assertEqual(filled(search, {"text": "--force"}), ["find", "--text=--force"])
        with self.assertRaises(HostError):
            filled(search, {})

    def worker(self, head="name: note-worker\ndescription: Writes \"one\" note.\ntools: Bash, WebSearch\nmodel: inherit\neffort: high"):
        (self.skill / "agents").mkdir(exist_ok=True)
        (self.skill / "agents" / "note-worker.md").write_text(f"---\n{head}\n---\nWrite the note you are given.\n")

    def test_the_contract_may_give_the_agent_tools_and_subagents(self):
        self.worker()
        self.write({**CONTRACT, "chat": {"tools": ["WebSearch"], "subagents": "agents"}})
        app = load(self.skill)
        self.assertEqual((app.tools, app.subagents), (("WebSearch",), "agents"))
        self.assertEqual(subagents(app.folder, app.subagents), {"note-worker": {
            "description": 'Writes "one" note.', "prompt": "Write the note you are given.", "tools": ["Bash", "WebSearch"],
            "model": "inherit", "effort": "high"}})
        self.assertEqual(subagents(app.folder, ""), {})

    def test_a_served_host_puts_the_subagents_into_the_users_own_folders(self):
        self.worker()
        write_forms(self.skill / "agents")
        with tempfile.TemporaryDirectory() as folder:
            home = Path(folder)
            claude, codex = home / ".claude/agents/note-worker.md", home / ".codex/agents/note_worker.toml"
            self.assertEqual(lent(self.skill, "agents", home), [claude, codex])
            self.assertEqual((claude.resolve(), codex.is_symlink()), ((self.skill / "agents/note-worker.md").resolve(), False))
            self.assertEqual(codex.read_text(), (self.skill / "agents/note_worker.toml").read_text())
            claude.unlink()
            claude.write_text("mine")
            codex.write_text("name = 'mine'\n")
            self.assertEqual(lent(self.skill, "agents", home), [])
            self.assertEqual((claude.read_text(), codex.read_text()), ("mine", "name = 'mine'\n"))
            self.assertEqual(lent(self.skill, "", home), [])

    def test_coming_into_a_host_and_leaving_it_are_callbacks_of_the_lifecycle(self):
        self.write({**CONTRACT, "lifecycle": {"onMounted": ["subscribe", "--url={url}"], "onUnmounted": ["unsubscribe"]}})
        app = load(self.skill)
        self.assertEqual((app.on_mounted, app.on_unmounted), (("subscribe", "--url={url}"), ("unsubscribe",)))
        self.write({**CONTRACT, "events": {"subscribe": ["subscribe", "--url={url}"]}})
        with self.assertRaisesRegex(HostError, "onMounted"):
            load(self.skill)

    def test_a_contract_that_still_names_a_preamble_is_told_what_took_its_place(self):
        self.write({**CONTRACT, "chat": {"preamble": "You keep the notes in {workdir}.\n"}})
        with self.assertRaisesRegex(HostError, "chat.instructions"):
            load(self.skill)

    def test_a_subagent_without_a_name_is_a_defect_of_the_skill(self):
        (self.skill / "agents").mkdir()
        (self.skill / "agents" / "broken.md").write_text("Just words.")
        self.assertRaises(HostError, subagents, self.skill, "agents")

    def test_the_form_for_codex_is_written_from_the_same_file(self):
        self.worker()
        written = write_forms(self.skill / "agents")
        self.assertEqual([path.name for path in written], ["note_worker.toml"])
        import tomllib
        read = tomllib.loads(written[0].read_text())
        self.assertEqual(read, {"name": "note_worker", "description": 'Writes "one" note.', "model_reasoning_effort": "high",
                                "developer_instructions": "Write the note you are given.\n"})
        self.assertRaises(AgentError, codex_roles.form, "x", {"description": "d", "prompt": "a ''' b"})
        found = subagents(self.skill, "agents")
        self.assertEqual(codex_roles.roles(self.skill / "agents", found), {"note_worker": {"description": 'Writes "one" note.', "file": str(written[0])}})
        self.assertEqual(stale(self.skill / "agents"), [])
        self.worker("name: note-worker\ndescription: Writes two notes.")  # the definition changed: its form is old
        self.assertEqual(stale(self.skill / "agents"), written)

    def test_the_design_system_names_every_widget_it_holds(self):
        from host.static import UI, shared_file
        widgets = sorted(path.name for path in UI.glob("*.js") if path.name not in ("all.js", "demo.js", "tokens.js"))
        everything = (UI / "all.js").read_text()
        self.assertEqual([name for name in widgets if f'"./{name}"' not in everything], [])
        # ask.js is a function that asks with widgets, copying.js puts a text on the clipboard, links.js marks links to notes inside them, figures.js works out
        # what charts.js draws, texts.js holds the words the widgets say themselves: none of them is a widget itself
        for name in (name for name in widgets if name not in ("ask.js", "copying.js", "links.js", "figures.js", "texts.js")):
            self.assertRegex((UI / name).read_text(), r'(?s)"ui-[a-z]+".*customElements\.define\(|customElements\.define\("ui-')
        self.assertEqual(shared_file("ui/slider.js"), (True, UI / "slider.js"))
        self.assertEqual(shared_file("ui/../asgi.py"), (True, None))  # nothing outside the folder
        self.assertEqual(shared_file("js/app.js"), (False, None))

    def test_check_gives_only_the_lines_that_count(self):
        app = load(self.skill)
        work = open_work(app, Cli(app, self.skill))
        self.assertEqual(work, "Notes check reports 1 open point(s):\nERROR broken\nFix it.")

    def test_a_fresh_check_tells_the_agent_only_what_was_not_open_when_the_message_came(self):
        from host.chat import Gate
        contract = json.loads((self.skill / "app.json").read_text())
        self.assertIn("ERROR broken", Gate(load(self.skill), Cli(load(self.skill), self.skill))())  # not fresh: all of it
        contract["check"]["fresh"] = True
        self.write(contract)
        app = load(self.skill)
        gate = Gate(app, Cli(app, self.skill))
        self.assertIn("ERROR broken", gate())  # nobody looked before: everything counts
        gate.look()
        self.assertEqual(gate(), "")


class Heard(Subscriber):
    def __init__(self):
        self.events, self.turns = [], 0

    def receive(self, event):
        self.events.append(event)

    def idle(self):
        self.turns += 1


@unittest.skipUnless(testing, "FastAPI and uvicorn are not installed")
class TestMounted(SkillBase):
    def setUp(self):
        super().setUp()
        app = load(self.skill)
        chat = AgentChat([FakeAgent()], Pool(), self.skill, spawn=lambda *a, **k: FakeProcess(["say hi\n"]))
        mount = Mounted(app, Cli(app, self.skill), chat, Attachments(self.skill / "files"), "my-notes")
        self.heard = Heard()
        self.pump = Pump(self.heard)
        accounts = testing.test_accounts(self.skill)
        host = Host(testing.KEY, {"apps/notes": mount}, Transcriber(None), self.pump, testing.test_access(accounts),
                    changes=Changes())
        self.caller = testing.served(self, host, accounts)
        self.caller.sign_in()
        self.accounts = accounts

    def call(self, path, body=None):
        return self.caller.call(path, body)[:2]

    def test_app_answers_only_below_its_prefix(self):
        status, text = self.call("/apps/notes/api/items/n-1?last=2")
        self.assertEqual((status, json.loads(text)["args"]), (200, ["--dir", str(self.skill), "show", "n-1", "--last=2"]))
        self.assertEqual(self.call("/apps/notes/")[1], "<p>notes</p>")
        (self.skill / "pages" / "app.webmanifest").write_text('{"name": "Notes"}')
        manifest = self.caller.call("/apps/notes/app.webmanifest")
        self.assertEqual((manifest[0], manifest[2].getheader("Content-Type")), (200, "application/manifest+json; charset=utf-8"))
        self.assertEqual(self.call("/api/items/n-1")[0], 404)

    def test_a_page_opened_at_a_place_of_its_own_gets_the_index_with_a_base_back_to_its_folder(self):
        (self.skill / "pages" / "index.html").write_text('<html><head><script src="js/start.js"></script></head></html>')
        page = lambda path, **headers: self.caller.call(path, headers=headers)  # noqa: E731
        status, text, response = page("/apps/notes/_files/crm/invoices", **{"Sec-Fetch-Mode": "navigate"})
        self.assertEqual((status, response.getheader("Content-Type")), (200, "text/html; charset=utf-8"))
        self.assertIn('<head>\n  <base href="../../">', text)
        self.assertIn('<base href="./">', page("/apps/notes/_vault", Accept="text/html,*/*")[1])
        self.assertIn("base-uri 'self'", response.getheader("Content-Security-Policy"))
        self.assertEqual(page("/apps/notes/js/missing.js", **{"Sec-Fetch-Mode": "cors"})[0], 404)  # a script that is not there stays missing
        self.assertEqual(page("/apps/notes/_vault")[0], 404)  # nor does an address that no browser opens as a page get one

    def test_a_widget_shows_what_its_command_prints_as_far_as_its_template_knows(self):
        status, text = self.call("/apps/notes/api/widgets/due?n=4")
        self.assertEqual((status, json.loads(text)), (200, {"items": [{"title": "Call Anna", "detail": "", "open": "c/1"}], "more": 4, "empty": "", "open": ""}))
        self.assertEqual(self.call("/apps/notes/api/widgets/none")[0], 404)
        status, text = self.call("/apps/notes/api/widgets/broken")
        self.assertEqual((status >= 400, "could not be read" in text), (True, True))

    def test_every_app_serves_the_chat_of_the_kit(self):
        status, text = self.call("/apps/notes/kit/chat.js")
        self.assertEqual((status, 'customElements.define("agent-chat"' in text), (200, True))
        self.assertIn("--chat-accent", self.call("/apps/notes/kit/styles.js")[1])
        self.assertIn("LitElement", self.call("/apps/notes/kit/vendor/lit.js")[1])
        self.assertEqual(self.call("/apps/notes/kit/../chat.py")[0], 404)
        self.assertIn("ui-slider", self.call("/apps/notes/ui/slider.js")[1])  # the design system, beside the chat
        self.assertEqual(self.call("/apps/other/api/items/n-1")[0], 404)

    def test_a_wake_call_fetches_events_and_delivers_only_what_the_contract_declares(self):
        outsider = testing.Caller(self.caller.port)  # no session: the call carries nothing
        self.addCleanup(outsider.close)
        woken = outsider.call("/apps/notes/api/events/wake", {}, origin=False)
        self.assertEqual(json.loads(woken[1]), {"woken": 1})
        self.assertEqual(self.heard.events, [Event("my-notes", 1, "note.added", "2026-01-01T10:00:00", {"title": "A", "words": 3})])
        self.assertEqual(len(self.pump.rejected), 2)
        self.assertIn("wrong arguments: ['words']", self.pump.rejected[0])

    def test_an_apps_files_are_listed_and_opened_through_its_commands(self):
        top = json.loads(self.call("/apps/notes/api/files")[1])
        self.assertEqual((top["folders"], top["files"][0]["title"]), ([{"name": "old", "title": "Old notes"}], "Plan"))
        self.assertEqual(json.loads(self.call("/apps/notes/api/files?folder=old")[1])["folders"], [])
        self.assertEqual(self.call("/apps/notes/api/files/open", {"name": "plan.txt"}), (200, "the plan\n"))
        self.assertEqual(self.call("/apps/notes/api/files/open", {"name": "other.txt"})[0], 404)

    def test_a_video_is_handed_back_range_by_range_for_the_player(self):
        status, text, response = self.caller.call("/apps/notes/api/files/open", {"name": "clip.mp4"})
        self.assertEqual((status, text, response.getheader("Content-Type"), response.getheader("Accept-Ranges")), (200, "0123456789", "video/mp4", "bytes"))
        for asked, part, span in (("bytes=2-5", "2345", "bytes 2-5/10"), ("bytes=7-", "789", "bytes 7-9/10"), ("bytes=-2", "89", "bytes 8-9/10"),
                                  ("bytes=8-40", "89", "bytes 8-9/10")):
            status, text, response = self.caller.call("/apps/notes/api/files/open", {"name": "clip.mp4"}, headers={"Range": asked})
            self.assertEqual((status, text, response.getheader("Content-Range")), (206, part, span), asked)
        status, _, response = self.caller.call("/apps/notes/api/files/open", {"name": "clip.mp4"}, headers={"Range": "bytes=10-"})
        self.assertEqual((status, response.getheader("Content-Range")), (416, "bytes */10"))
        self.assertEqual(self.caller.call("/apps/notes/api/files/open", {"name": "plan.txt"}, headers={"Range": "bytes=0-1"})[:2], (200, "the plan\n"))
        self.assertEqual(self.call("/apps/notes/api/files/save", {"name": "plan.txt", "text": "a new plan"})[0], 404)  # nothing is changed here

    def test_a_page_adds_a_file_through_the_apps_command_and_the_host_keeps_nothing(self):
        status, text, _ = self.caller.call("/apps/notes/api/files/add", raw=b"%PDF-1.4 a lease",
                                           headers={"x-name": "Lease%202027.pdf", "x-folder": "Contracts"})
        said = json.loads(text)["output"]
        self.assertEqual((status, said.startswith("File added: Contracts/Lease 2027.pdf from ")), (200, True))
        self.assertEqual((self.skill / "taken" / "Contracts" / "Lease 2027.pdf").read_bytes(), b"%PDF-1.4 a lease")
        self.assertFalse(Path(said.split(" from ", 1)[1]).exists())  # what the host held is gone
        self.assertEqual(self.caller.call("/apps/notes/api/files/add", raw=b"", headers={"x-name": "empty.txt"})[0], 400)

    def test_a_route_that_takes_a_file_holds_it_while_its_command_runs_and_only_for_an_administrator(self):
        status, text, _ = self.caller.call("/apps/notes/api/import?folder=In", raw=b"PK zip", headers={"x-name": "shop.zip"})
        said = json.loads(text)["output"]
        self.assertEqual((status, said.startswith("File added: In/shop.zip from ")), (200, True))
        self.assertFalse(Path(said.split(" from ", 1)[1]).exists())
        status, text = self.call("/apps/notes/api/import", {"path": "/etc/passwd"})  # {path} is always the file the host holds
        self.assertEqual((status, "/etc/passwd" in text, "from /" in text), (200, False, True))
        self.accounts.add("bob", testing.PASSWORD)
        other = testing.Caller(self.caller.port)
        self.addCleanup(other.close)
        other.sign_in("bob")
        self.assertIn("Only an administrator", other.call("/apps/notes/api/import", raw=b"PK zip", headers={"x-name": "shop.zip"})[1])

    def test_an_app_without_files_says_so(self):
        contract = {key: value for key, value in CONTRACT.items() if key != "files"}
        self.assertEqual(load_from(self, contract).files_list, ())

    def test_an_open_page_is_told_which_app_has_something_new(self):
        stream = self.caller.listen()
        self.assertEqual((stream.status, stream.getheader("Content-Type")), (200, "text/event-stream; charset=utf-8"))
        self.call("/apps/notes/api/run", {"command": "add", "positional": ["n-2"]})
        self.assertEqual(self.caller.heard(stream), {"place": "apps/notes"})
        self.call("/apps/notes/api/changed", {})  # the app's own command line changed something
        self.assertEqual(self.caller.heard(stream), {"place": "apps/notes"})

    def test_the_stream_of_changes_needs_a_session(self):
        outsider = testing.Caller(self.caller.port)
        self.addCleanup(outsider.close)
        self.assertEqual(outsider.listen().status, 401)

    def test_an_event_is_delivered_once_and_a_page_command_wakes_too(self):
        self.call("/apps/notes/api/events/wake", {})
        self.call("/apps/notes/api/run", {"command": "add", "positional": ["n-2"]})
        for _ in range(50):  # the look comes after the answer of the command
            if self.heard.turns == 2:
                break
            time.sleep(0.05)
        self.assertEqual((len(self.heard.events), self.heard.turns), (1, 2))

    def test_page_commands_and_info_come_from_the_contract(self):
        self.assertEqual(self.call("/apps/notes/api/run", {"command": "add", "positional": ["n-2"]})[0], 200)
        self.assertEqual(self.call("/apps/notes/api/run", {"command": "show"})[0], 400)
        info = json.loads(self.call("/apps/notes/api/chat/info")[1])
        self.assertEqual((info["app"], info["speech"]), ({"name": "notes", "title": "Notes", "icon": "note"}, False))
        self.assertEqual(self.call("/apps/notes/api/search", {"text": ["a"]})[0], 400)


if __name__ == "__main__":
    unittest.main()
