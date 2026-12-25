"""A real workspace in a real browser: a folder of its own, a host on a free port, an account, an app, and an agent
that answers from a script. Nothing of the computer it runs on is used: no signed-in agent, no keychain, no model."""
from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

HOME = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(HOME / "lib"), str(HOME)]

from host import Accounts  # noqa: E402

NAME, PASSWORD = "anna", "a long test phrase"
WAIT_MS = 15_000
PHONE = {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True}
DESKTOP = {"viewport": {"width": 1280, "height": 860}}
SHOTS = os.environ.get("EFEX_SHOTS", "")  # a folder: the pages are kept there as pictures

# What stands in for Claude Code: it says who it is, asks before it sends, and answers what it was told.
AGENT = '''#!{python}
import json, sys
if "auth" in sys.argv:
    print(json.dumps({{"loggedIn": True}})); sys.exit()
def say(**what): print(json.dumps(what), flush=True)
def text(words): say(type="stream_event", event={{"type": "content_block_delta", "delta": {{"type": "text_delta", "text": words}}}})
say(type="system", subtype="init", session_id="s-1")
answers = 0
for line in sys.stdin:
    told = json.loads(line)
    if told.get("type") == "control_response":
        allowed = told["response"]["response"]["behavior"] == "allow"
        text("Sent." if allowed else "Not sent.")
    else:
        words = told["message"]["content"]
        if "send" in words.lower():
            say(type="control_request", request_id="r-1", request={{"subtype": "can_use_tool", "tool_name": "Bash", "input": {{"command": "send-offer"}}}})
            continue
        text("Heard: ok.\\nDone: answered")
    answers += 1  # the numbers by model are those of the session so far
    say(type="result", is_error=False, result="", duration_ms=1200, total_cost_usd=0.01 * answers,
        modelUsage={{"claude": {{"inputTokens": 100 * answers, "outputTokens": 20 * answers, "cacheReadInputTokens": 900 * answers, "cacheCreationInputTokens": 0}}}},
        usage={{"input_tokens": 100, "output_tokens": 20, "cache_read_input_tokens": 900, "cache_creation_input_tokens": 0}})
'''

NOTES = '''import json, sys
from pathlib import Path
work = Path(sys.argv[sys.argv.index("--dir") + 1])
file, args = work / "notes.json", sys.argv[3:]
held = json.loads(file.read_text()) if file.is_file() else ["Call Brandt back"]
if args[0] == "list":
    print(json.dumps({"notes": held}))
elif args[0] == "add":
    file.write_text(json.dumps([*held, args[1].split("=", 1)[1]]))
elif args[0] == "search":
    words = args[1].split("=", 1)[1].lower()
    print(json.dumps({"items": [{"title": note, "detail": "Note", "open": "n/1"} for note in held if words in note.lower()]}))
elif args[0] == "backup":
    (Path(args[1].split("=", 1)[1]) / "notes.json").write_text(json.dumps(held))
elif args[0] == "restore":
    file.write_text((Path(args[1].split("=", 1)[1]) / "notes.json").read_text())
'''
CONTRACT = {"name": "jotter", "title": "Jotter", "description": "Keeps notes.", "cli": ["python", "jotter.py"], "workdir": {"option": "--dir"},
            "static": "pages", "frontend": {"module": "app.js"}, "routes": [{"get": "notes", "run": ["list"]}], "commands": ["add"], "search": ["search", "--text={text}"],
            "backup": {"save": ["backup", "--to={folder}"], "restore": ["restore", "--from={folder}"]}}
PAGE = '''export function mount(root, { base }) {
  root.innerHTML = "<h1>Jotter</h1><ul></ul>";
  fetch(`${base}api/notes`).then((said) => said.json()).then(({ notes }) => { root.querySelector("ul").innerHTML = notes.map((note) => `<li>${note}</li>`).join(""); });
  return () => {};
}
'''


def skill(folder: Path, contract: dict = CONTRACT) -> Path:
    (folder / "pages").mkdir(parents=True)
    (folder / "jotter.py").write_text(NOTES)
    (folder / "app.json").write_text(json.dumps(contract))
    (folder / "SKILL.md").write_text("---\nname: jotter\ndescription: Keeps notes.\n---\n")
    (folder / "pages" / "app.js").write_text(PAGE)
    return folder


def free_port() -> int:
    with socket.create_server(("127.0.0.1", 0)) as found:
        return found.getsockname()[1]


def own_address() -> str:
    """The address of this computer in its network, "" without one."""
    from host.listen import addresses
    return next(iter(addresses()), "")


class Bench:
    def __init__(self) -> None:
        self._folder = tempfile.TemporaryDirectory(prefix="efex-browser-")
        self.at = Path(self._folder.name).resolve()
        self.root, self.port, self.host = self.at / "agency", free_port(), None
        programs, home = self.at / "bin", self.at / "home"
        programs.mkdir()
        home.mkdir()
        (programs / "claude").write_text(AGENT.format(python=sys.executable))
        (programs / "claude").chmod(0o755)
        self.env = {**os.environ, "PATH": f"{programs}:/usr/bin:/bin:/usr/sbin:/sbin", "HOME": str(home), "PYTHONUNBUFFERED": "1", "EFEX_KEYS": str(self.at / "keys"),
                    "EFEX_WHISPER_MODEL": str(self.at / "no-model.bin")}
        self.efex("init", "--title", "Agency")
        self.efex("setup", "--done")

    def efex(self, *args: str, stdin: str = "") -> str:
        done = subprocess.run([sys.executable, str(HOME / "scripts" / "efex.py"), "--root", str(self.root), *args],
                              input=stdin, capture_output=True, text=True, env=self.env, timeout=60)
        if done.returncode:
            raise AssertionError(f"efex {' '.join(args)}: {done.stderr or done.stdout}")
        return done.stdout

    def start(self, account: bool = True) -> None:
        if account:
            Accounts(self.root / "accounts.sqlite").add(NAME, PASSWORD)
        self.log = (self.at / "host.log").open("w")
        self.host = subprocess.Popen([sys.executable, str(HOME / "scripts" / "efex.py"), "--root", str(self.root), "web", "--port", str(self.port)],
                                     stdout=self.log, stderr=subprocess.STDOUT, env=self.env)
        until = time.monotonic() + 30
        while time.monotonic() < until:
            try:
                return urllib.request.urlopen(f"http://127.0.0.1:{self.port}/health", timeout=1).close()
            except OSError:
                time.sleep(0.1)
        raise AssertionError(self.said())

    def said(self) -> str:
        """What the host printed in its terminal."""
        return (self.at / "host.log").read_text()

    def address(self, host: str = "127.0.0.1") -> str:
        return f"http://{host}:{self.port}"

    def mounted(self, app: str) -> None:
        """Waits till the running host serves an app that was added from outside: it looks every few seconds."""
        until = time.monotonic() + 30
        while time.monotonic() < until:
            try:
                return urllib.request.urlopen(f"{self.address()}/apps/{app}/index.html", timeout=5).close()
            except urllib.error.URLError:
                time.sleep(0.3)
        raise AssertionError(f"The host did not take in {app}: {self.said()}")

    def close(self) -> None:
        if self.host:
            self.host.terminate()
            self.host.wait(timeout=20)
            self.log.close()
        self._folder.cleanup()


class BrowserCase(unittest.TestCase):
    """One workspace and one browser for the tests of a class; a page of its own for each test. What a page reports
    as an error fails the test."""

    @classmethod
    def setUpClass(cls):
        cls.bench = Bench()
        cls.addClassCleanup(cls.bench.close)
        cls.prepared(cls.bench)
        cls.bench.start()
        driver = sync_playwright().start()
        cls.addClassCleanup(driver.stop)
        cls.browser = driver.chromium.launch(channel=os.environ.get("EFEX_BROWSER") or None)
        cls.addClassCleanup(cls.browser.close)

    @classmethod
    def prepared(cls, bench: Bench) -> None:
        """What the workspace holds before its host starts."""

    def page(self, screen: dict = DESKTOP, host: str = "127.0.0.1", signed_in: bool = True, path: str = "/"):
        context = self.browser.new_context(locale="en-US", base_url=self.bench.address(host), **screen)
        self.addCleanup(context.close)
        page = context.new_page()
        page.set_default_timeout(WAIT_MS)
        broken = []
        page.on("pageerror", lambda error: broken.append(str(error)))
        self.addCleanup(lambda: self.assertEqual(broken, []))
        if signed_in:
            self.sign_in(page)
        page.goto(path)
        return page

    def sign_in(self, page) -> None:
        page.goto("/login")
        page.fill("input[name=name]", NAME)
        page.fill("input[name=password]", PASSWORD)
        page.keyboard.press("Enter")
        page.wait_for_url(lambda url: "/login" not in url)

    def shot(self, page, name: str) -> None:
        if SHOTS:
            page.wait_for_timeout(500)  # what moves comes to rest
            page.screenshot(path=str(Path(SHOTS) / f"{name}.png"))
