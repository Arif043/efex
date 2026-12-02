"""Webhooks: an app names addresses anybody may call, the host hands each call to its command and sets the limits."""
import json
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace

from host import HostError, load
from host import hooks as hooks_module
from host.cli import Cli
from host.hooks import Hooks
from host.host import Host
from host.logs import Spool
from host.speech import Transcriber

try:
    from host import testing
except ImportError:  # no FastAPI here: what needs a server is skipped
    testing = None

# A handler as an app writes one: the call is JSON on standard input, the answer JSON on standard output.
SCRIPT = """import json, sys
call = json.load(sys.stdin)
def respond(status, body=""):
    print(json.dumps({"status": status, "body": body}))
if sys.argv[1] == "broken":
    sys.exit("Error: no store")
if call["headers"].get("x-secret") != "right":
    respond(403, "who are you")
elif call["method"] == "GET":
    respond(200, call["query"]["challenge"])
else:
    respond(200, {"account": call["values"]["account"], "text": json.loads(call["body"])["text"]})
"""
CONTRACT = {"name": "post", "cli": ["python", "post.py"], "static": "pages",
            "webhooks": {"telegram/{account}": ["telegram", "{account}"], "broken": ["broken"]}}


class HooksBase(unittest.TestCase):
    def setUp(self):
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (self.folder / "post.py").write_text(SCRIPT)
        (self.folder / "app.json").write_text(json.dumps(CONTRACT))
        app = load(self.folder)
        self.mount = SimpleNamespace(app=app, cli=Cli(app, self.folder, env=Spool(self.folder / "logs" / "post.jsonl").env), name="post")
        self.noted, self.woken = [], []
        self.host = SimpleNamespace(note=lambda *told: self.noted.append(told))

    def call(self, hooks, path="telegram/main", method="POST", secret="right", body=b'{"text": "hello"}', query=None):
        return hooks.answer(self.host, self.mount, {"method": method, "path": path, "headers": {"x-secret": secret}, "query": query or {}}, body)


class TestHooks(HooksBase):
    def test_the_command_gets_the_call_and_its_answer_goes_back(self):
        reply = self.call(Hooks())
        self.assertEqual((reply.status, reply.body), (200, {"account": "main", "text": "hello"}))
        asked = self.call(Hooks(), method="GET", query={"challenge": "1234"})
        self.assertEqual((asked.status, asked.body), (200, "1234"))

    def test_whether_a_call_is_genuine_is_the_apps_to_say(self):
        self.assertEqual(self.call(Hooks(), secret="wrong").status, 403)

    def test_an_address_the_contract_does_not_name_is_unknown(self):
        self.assertEqual(self.call(Hooks(), path="whatsapp").status, 404)

    def test_a_command_that_breaks_is_an_error_of_the_app_and_is_noted(self):
        self.assertEqual(self.call(Hooks(), path="broken").status, 500)
        self.assertEqual(self.noted, [("post", "error", "webhook", "broken: Error: no store")])

    def test_a_call_too_large_or_one_too_many_is_refused(self):
        self.assertEqual(self.call(Hooks(), body=b"x" * (hooks_module.MAX_BODY + 1)).status, 413)
        self.assertEqual(self.call(Hooks(), body=b"\xff").status, 400)
        hooks, now = Hooks(clock=lambda: now[0]), [1000.0]
        hooks._came[("post", "telegram/{account}")] = [999.0] * hooks_module.MAX_A_MINUTE
        self.assertEqual(self.call(hooks).status, 429)
        now[0] += 61  # a minute later it is taken again
        self.assertEqual(self.call(hooks).status, 200)

    def test_a_contract_names_each_webhook_with_its_command(self):
        (self.folder / "app.json").write_text(json.dumps({**CONTRACT, "webhooks": ["telegram"]}))
        with self.assertRaisesRegex(HostError, "webhooks"):
            load(self.folder)


@unittest.skipUnless(testing, "needs FastAPI")
class TestHooksServed(HooksBase):
    def test_anybody_may_call_a_webhook_and_the_app_is_looked_at_afterwards(self):
        accounts = testing.test_accounts(self.folder)
        host = Host(testing.KEY, {"apps/post": self.mount}, Transcriber(None, None, None), None, testing.test_access(accounts), hooks=Hooks())
        object.__setattr__(host, "wake", self.woken.append)
        outsider = testing.served(self, host, accounts)  # no session
        status, text, _ = outsider.call("/apps/post/hooks/telegram/main", {"text": "hello"}, headers={"x-secret": "right"}, origin=False)
        self.assertEqual((status, json.loads(text)), (200, {"account": "main", "text": "hello"}))
        for _ in range(200):  # the look comes once the answer is out
            if self.woken:
                break
            time.sleep(0.01)
        self.assertEqual(self.woken, [self.mount])
        self.assertEqual(outsider.call("/apps/post/hooks/telegram/main", {"text": "hello"}, origin=False)[0], 403)
        self.assertEqual(outsider.call("/apps/post/api/chat/info")[0], 401)  # everything else still asks who calls


if __name__ == "__main__":
    unittest.main()
