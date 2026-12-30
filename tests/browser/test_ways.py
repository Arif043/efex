"""The ways a person goes most, each in a real browser on a phone and on a desk, and by the address of the own network.
Run: uv run --with-requirements requirements.txt --with playwright python -m unittest discover -s tests/browser"""
import re
import unittest
import urllib.error
import urllib.request

from bench import DESKTOP, NAME, PASSWORD, PHONE, Bench, BrowserCase, own_address, skill

SCREENS = {"phone": PHONE, "desk": DESKTOP}


class TestFirstStart(BrowserCase):
    def test_the_link_of_the_terminal_makes_the_first_account(self):
        bench = Bench()
        self.addCleanup(bench.close)
        bench.start(account=False)
        link = re.search(r"http://\S+/login\S*#\S+", bench.said())
        self.assertIsNotNone(link, bench.said())
        page = self.browser.new_context(locale="en-US").new_page()
        page.goto(link[0])
        page.fill("input[name=name]", NAME)
        page.fill("input[name=password]", PASSWORD)
        page.fill("input[name=again]", PASSWORD)
        page.keyboard.press("Enter")
        page.wait_for_url(lambda url: "/login" not in url)
        self.shot(page, "first")
        page.get_by_text("Inbox").filter(visible=True).first.wait_for()
        page.goto(bench.address() + "/")
        page.get_by_role("button", name="Open the Skill Store").click()  # what there is to do first in a workspace without apps
        page.wait_for_url("**/_store")


class TestWays(BrowserCase):
    @classmethod
    def prepared(cls, bench):
        bench.efex("add", str(skill(bench.at / "jotter")))
        bench.efex("note-add", "--title", "Prices", "--line", "A day costs 900 EUR.")

    def test_who_is_not_signed_in_sees_the_sign_in_page(self):
        page = self.page(signed_in=False, path="/_inbox")
        page.wait_for_url("**/login*")
        page.fill("input[name=name]", NAME)
        page.fill("input[name=password]", "not the password")
        page.keyboard.press("Enter")
        page.get_by_text("Name or password is wrong.").wait_for()

    def test_name_and_password_never_stand_in_the_address(self):
        for part in ("login.js", "auth/first"):  # what is still on its way when the person presses Enter
            with self.subTest(part):
                self.signs_in_before_it_came(part)

    def signs_in_before_it_came(self, part):
        page = self.page(signed_in=False, path="about:blank")
        asked, held = [], []
        page.on("request", lambda request: asked.append(request.url))
        page.route(f"**/{part}", lambda route: held.append(route))
        page.goto("/login", wait_until="commit")
        page.fill("input[name=name]", NAME)
        page.fill("input[name=password]", PASSWORD)
        while not held:
            page.wait_for_timeout(20)
        page.keyboard.press("Enter")
        page.wait_for_timeout(300)  # time in which a browser would send the form itself
        self.assertEqual(page.url, self.bench.address() + "/login")
        held[0].continue_()
        if part == "login.js":
            page.locator("form button:enabled").wait_for()
            page.keyboard.press("Enter")
        page.wait_for_url(lambda url: "/login" not in url)
        self.assertEqual([url for url in asked if "password" in url], [])

    def test_a_skill_written_by_new_skill_is_an_app_that_works(self):
        made = self.bench.at / "reading"
        self.bench.efex("new-skill", "Reading list", "--to", str(made))
        self.bench.efex("add", str(made))
        self.bench.mounted("reading-list")
        for name, screen in SCREENS.items():
            with self.subTest(name):
                page = self.page(screen, path="/reading-list")
                box = page.get_by_role("textbox", name="What is to be kept?")
                for title in (f"The Trial {name}", f"The Castle {name}"):
                    box.fill(title)
                    box.press("Enter")
                    page.get_by_role("switch", name=f"Done: {title}").wait_for()
                page.get_by_role("switch", name=f"Done: The Castle {name}").click()
                page.locator(f"ui-group[heading=Done] ui-row[label='The Castle {name}']").wait_for()
                self.assertEqual(page.get_by_role("switch", name=f"Done: The Trial {name}").get_attribute("aria-checked"), "false")
                page.get_by_role("button", name="Assistant").click()
                page.get_by_role("textbox", name="Message").wait_for()
                self.shot(page, f"skill-{name}")

    def test_an_app_opens_from_its_tile(self):
        for name, screen in SCREENS.items():
            with self.subTest(name):
                page = self.page(screen)
                self.shot(page, f"home-{name}")
                page.get_by_text("Jotter").first.click()
                page.get_by_text("Call Brandt back").wait_for()

    def test_the_agent_answers_and_asks_before_it_acts(self):
        for name, screen in SCREENS.items():
            with self.subTest(name):
                page = self.page(screen, path="/_agent")
                self.talk(page)
                self.shot(page, f"chat-{name}")

    def talk(self, page):
        box = page.get_by_role("textbox", name="Message")
        box.fill("Hello")
        box.press("Enter")
        page.get_by_text("Heard: ok.").first.wait_for()
        page.get_by_text("Done: answered").first.wait_for()
        page.get_by_text("working", exact=True).wait_for(state="hidden")
        box.fill("Send the offer")
        box.press("Enter")
        page.get_by_role("button", name="Allow").first.click()
        page.get_by_text("Sent.", exact=True).first.wait_for()

    def test_a_message_sent_before_the_agents_are_known_is_not_lost(self):
        page = self.page(signed_in=True)
        held, known = [], []
        page.route("**/chat/info", lambda route: route.continue_() if known else held.append(route))
        page.goto("/_agent")
        box = page.get_by_role("textbox", name="Message")
        box.fill("Hello")
        while not held:
            page.wait_for_timeout(20)
        box.press("Enter")
        page.wait_for_timeout(300)  # time in which it would be dropped
        known.append(True)
        for route in held:
            route.continue_()
        page.get_by_text("Heard: ok.").first.wait_for()

    @unittest.skipUnless(own_address(), "this computer is in no network")
    def test_by_the_address_of_the_network_the_chat_works_and_a_link_is_copied(self):
        page = self.page(PHONE, host=own_address(), path="/_agent")
        self.assertFalse(page.evaluate("isSecureContext"))
        self.talk(page)
        page = self.page(DESKTOP, host=own_address())
        page.get_by_text("Jotter").first.wait_for()  # the page listens for its keys from here on
        page.keyboard.press("Control+k")
        page.keyboard.type("Prices")
        page.get_by_role("option", name=re.compile("Prices")).first.wait_for()
        page.keyboard.press("Shift+Enter")
        page.get_by_text("Link copied").wait_for()

    def test_the_search_finds_what_an_app_holds_and_a_chat(self):
        page = self.page(DESKTOP, path="/_agent")
        self.talk(page)
        for words, line, there in (("Brandt", "Call Brandt back", "**/jotter/n/1"), ("Send the offer", "Heard|Hello", "**/_agent")):
            page.goto("/")
            page.get_by_text("Jotter").first.wait_for()
            page.keyboard.press("Control+k")
            page.keyboard.type(words)
            found = page.get_by_role("option", name=re.compile(line)).first
            found.wait_for()
            self.shot(page, f"search-{words.split()[0].lower()}")
            found.click()
            page.wait_for_url(there)
        page.get_by_text("Heard: ok.").first.wait_for()

    def test_a_task_goes_to_the_assistant_from_the_search_on_a_phone_and_from_an_app(self):
        page = self.page(PHONE, path="/")
        page.get_by_role("button", name="Search", exact=True).tap()
        page.keyboard.type("Plan the week")  # the field has the cursor without another tap
        line = page.get_by_role("option", name=re.compile("Ask the assistant"))
        line.wait_for()
        self.shot(page, "ask-phone")
        line.tap()
        page.wait_for_url("**/_agent")
        page.get_by_text("Plan the week").first.wait_for()
        desk = self.page(DESKTOP, path="/jotter")
        desk.locator("ui-spotlight").wait_for(state="attached")
        desk.keyboard.press("Control+k")
        desk.keyboard.type("Sort the files")
        desk.get_by_role("option", name=re.compile("Ask the assistant")).click()
        desk.wait_for_url("**/_agent")
        desk.get_by_text("Sort the files").first.wait_for()
        self.assertIsNone(desk.evaluate("sessionStorage.getItem('ui-spotlight.ask')"))  # handed over once: not again when the page is loaded anew

    def test_what_waits_in_the_inbox_is_answered_there(self):
        self.bench.efex("automation-add", "--name", "offer", "--title", "Morning offer", "--prompt", "Say hello")
        for name, screen in SCREENS.items():
            with self.subTest(name):
                self.wait_for_approval()
                page = self.page(screen, path="/_inbox")
                self.shot(page, f"inbox-{name}")
                page.get_by_role("button", name="Run it").first.click()
                page.get_by_text("Nothing waits.").first.wait_for()
                page.get_by_text("Last 24 hours").wait_for()  # and what ran stands under it
                page.get_by_text("Morning offer").first.click()
                page.get_by_text("1K tokens").first.wait_for()
                self.shot(page, f"inbox-day-{name}")

    def test_what_the_agents_used_up_is_shown_and_automations_get_a_limit(self):
        page = self.page(DESKTOP, path="/_agent")
        self.talk(page)
        for name, screen in SCREENS.items():
            with self.subTest(name):
                self.bench.efex("usage", "--limit", "0")
                page = self.page(screen, path="/_monitor")
                page.get_by_text("Usage", exact=True).click()
                page.get_by_text("Agent of the workspace", exact=True).filter(visible=True).first.wait_for()
                page.get_by_role("combobox", name="Tokens a day").select_option("5000000")
                self.shot(page, f"usage-{name}")
                self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"), screen["viewport"]["width"])
                self.assertIn("at 5,000,000 tokens a day", self.bench.efex("usage"))

    def wait_for_approval(self):
        from desk import Desk, Inbox
        Inbox(Desk(self.bench.root)).add("approval", "offer", "Morning offer: 08:00", "Say hello",
                                         {"event": "schedule", "on": "schedule", "prompt": "Say hello", "name": "Morning offer"})

    def test_a_skill_is_taken_in_from_a_zip(self):
        import json
        import shutil
        from bench import CONTRACT
        folder = skill(self.bench.at / "second", {**CONTRACT, "name": "second", "title": "Second book"})
        packed = shutil.make_archive(str(self.bench.at / "second"), "zip", folder)
        page = self.page(path="/_settings")
        page.get_by_role("button", name="Add app …").click()
        with page.expect_file_chooser() as choice:
            page.get_by_role("button", name="Choose file").click()
        choice.value.set_files(packed)
        page.get_by_role("button", name="Look at it").click()
        page.get_by_text("What it may do").wait_for()
        page.get_by_role("button", name="Add", exact=True).click()
        page.get_by_text("What it may do").wait_for(state="detached")
        page.goto("/")
        page.get_by_text("Second book").first.wait_for()
        self.assertIn("second", [app["name"] for app in json.loads(self.bench.efex("view", "apps"))["apps"]])

    def test_a_backup_is_made_and_made_by_itself_from_now_on(self):
        import json
        disk = self.bench.at / "disk"
        disk.mkdir(exist_ok=True)
        for name, screen in SCREENS.items():
            with self.subTest(name):
                self.bench.efex("backup-plan", "--every", "off", "--to", "")
                page = self.page(screen, path="/_backups")
                page.get_by_role("button", name="Back up now").click()
                page.get_by_text("Backup made.").wait_for()
                page.get_by_text("Every day").click()
                page.get_by_role("textbox", name="Second copy in").fill(str(disk))
                page.get_by_role("button", name="Save").click()
                page.get_by_text("Not copied yet").wait_for()
                self.shot(page, f"backups-{name}")
                plan = json.loads(self.bench.efex("view", "backups"))["plan"]
                self.assertEqual((plan["every"], plan["to"], plan["reached"]), ("day", str(disk), True))

    def test_every_page_of_the_workspace_opens_without_an_error_and_fits_a_phone(self):
        places = ("", "_agent", "_inbox", "_automations", "_files", "_store", "_vault", "_backups", "_record", "_monitor", "_users", "_settings", "_notes/")
        self.bench.efex("backup-plan", "--every", "day")
        page = self.page(PHONE)
        for place in places:
            with self.subTest(place):
                page.goto(f"/{place}")
                page.wait_for_timeout(700)
                self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"), 390)
                if not place:
                    continue  # at the sides of the home screen the arrows to its other pages wait out of sight
                for shown in page.locator(".page").filter(visible=True).all():
                    self.assertLessEqual(shown.evaluate("(at) => at.scrollWidth - at.clientWidth"), 0)

    def test_the_host_stands_behind_the_sign_in(self):
        with self.assertRaises(urllib.error.HTTPError) as refused:
            urllib.request.urlopen(f"{self.bench.address()}/api/apps")
        self.assertEqual(refused.exception.code, 401)
        refused.exception.close()


if __name__ == "__main__":
    unittest.main()
