"""Commands for the calls of the workspace's agent: ring the user, answer a call, say when calls may ring."""
from __future__ import annotations

import json
import os
import urllib.request
from datetime import datetime

from calls import RING_SECONDS, Calls, Hours, hours_of
from desk import Desk, Inbox
from push_commands import EVERY, Ringing, view as pushing
from root import Root, RootError
from voice_commands import provider, view as voicing
from window import Window

REASON_LETTERS = 80
# What the caller reads, and what is left in the inbox, by what became of the call.
TAKEN = "Taken. The user hears what you said and answers in the call, by voice, or in the chat."
LEFT = {Calls.DECLINED: ("Declined call", "Declined. What you said waits in the inbox."),
        Calls.MISSED: ("Missed call", "Nobody took the call. What you said waits in the inbox."),
        "quiet": ("Call in the quiet hours", "Not rung: the user wants no calls now. What you said waits in the inbox.")}


def _tell() -> None:
    """Lets the pages of the running host look again. Without a host nothing rings; the call is missed."""
    url, token = os.environ.get("HOST_URL"), os.environ.get("HOST_TOKEN")
    if not (url and token):
        return
    request = urllib.request.Request(f"{url}/api/changed", data=b"{}", headers={"X-Host-Token": token, "Content-Type": "application/json"})
    try:
        urllib.request.urlopen(request, timeout=10).close()
    except OSError:  # the pages hear of it with their next look
        pass


def _said(args) -> tuple[str, str]:
    reason, text = args.reason.strip(), args.text.strip()
    if not reason or not text or len(reason) > REASON_LETTERS:
        raise RootError(f"A call needs --reason (one line, at most {REASON_LETTERS} letters) and --text (what you say)")
    return reason, text


def call(root: Root, args, moment=datetime.now) -> None:
    """Rings the user and waits for what they do. What was said is never lost: untaken, it goes to the inbox."""
    reason, text = _said(args)
    desk = Desk(root.folder)
    calls, state = Calls(desk), "quiet"
    if hours_of(root.setting("calls")).rings(moment()):
        number = calls.ring(reason, text)
        _tell()
        ringing = Ringing(root, number, reason)
        state = calls.wait(number, args.wait, beat=ringing.beat, every=EVERY)
        if state == Calls.MISSED:
            ringing.missed()
    if state == Calls.TAKEN:
        return print(TAKEN)
    title, words = LEFT[state]
    Inbox(desk).add("notice", "call", f"{title}: {reason}", text, {"call": title, "reason": reason})
    _tell()
    print(words)


def call_answer(root: Root, args) -> None:
    """What the dashboard runs when the user takes a call or declines it."""
    state = Calls.TAKEN if args.decision == "take" else Calls.DECLINED
    if not Calls(Desk(root.folder)).answer(args.number, state):
        raise RootError(f"Call {args.number} does not ring any more")
    print(f"Call {args.number}: {state}")


def _changed(before: Hours, args) -> Hours:
    on = before.on if args.ring is None else args.ring == "on"
    quiet = Window() if args.no_quiet else Window((), args.quiet_from, args.quiet_to) if args.quiet_from or args.quiet_to else before.quiet
    return Hours(on, quiet)


def calls(root: Root, args) -> None:
    """Shows when calls ring and the last calls; with an option, changes when they ring."""
    before = hours_of(root.setting("calls"))
    hours = _changed(before, args)
    if hours != before:
        root.keep("calls", hours.stored())
    print(f"The agent's {hours.words()}.")
    for entry in reversed(Calls(Desk(root.folder)).recent(args.last)):
        print(f"{entry['id']}. {entry['created']} [{entry['state']}] {entry['reason']}")


def view(root: Root) -> dict:
    """What the dashboard shows of the calls: the one that rings, when calls may ring, and whose voice talks."""
    return {"call": Calls(Desk(root.folder)).ringing(), "hours": hours_of(root.setting("calls")).stored(), "voice": provider(root), "voicing": voicing(root),
            "push": pushing(root)}


def _call_options(p) -> None:
    p.add_argument("--reason", required=True, help="one line the user reads while it rings: what it is about")
    p.add_argument("--text", required=True, help="what you say when the call is taken: what happened and what you need, in a few sentences")
    p.add_argument("--wait", type=float, default=RING_SECONDS, help=f"seconds it rings (default {RING_SECONDS})")


def _answer_options(p) -> None:
    p.add_argument("number", type=int, help="number of the call")
    p.add_argument("decision", choices=("take", "decline"))


def _calls_options(p) -> None:
    p.add_argument("--ring", choices=("on", "off"), help="off: the agent's calls never ring, what it says goes to the inbox")
    p.add_argument("--quiet-from", default="", help="quiet hours from this time of day, HH:MM; needs --quiet-to")
    p.add_argument("--quiet-to", default="", help='quiet hours until this time; "22:00" to "07:00" runs over midnight')
    p.add_argument("--no-quiet", action="store_true", help="no quiet hours")
    p.add_argument("--last", type=int, default=10, help="how many calls to list (default 10)")


# command: (summary, example, function), as in aios.py
GUIDE = {
    "call": ("ring the user in the dashboard like a phone, for what cannot wait for the inbox; prints whether they took it",
             'call --reason "Deal Brandt: offer expires today" --text "Brandt has not answered the offer over 12,000 EUR. It expires at 18:00. Shall I extend it by a week?"', call),
    "call-answer": ("take or decline a call that rings; the dashboard does this", "call-answer 4 take", call_answer),
    "calls": ("when the agent's calls ring, and the last calls", "calls --quiet-from 22:00 --quiet-to 07:00", calls),
}
OPTIONS = {"call": _call_options, "call-answer": _answer_options, "calls": _calls_options}
