"""What the agents of a workspace use up: every answer with the tokens it took, for the workspace's own agent and for
the agents of the apps, kept in the root's store (desk.py).

An answer is found by what it was for: its owner is the chat it was given in, or the chat that handed the task on.
A run of an automation is such a chat ("run-12", runner.py), so what a run took is its own answers and those of the
apps it asked. Claude Code and Codex count a session as a whole; here the difference to the last answer is kept.

A limit a day holds back only automations that run by themselves: once the automations used that much today, one that
would start by itself asks in the inbox first, like one in the mode "confirm". Nothing that a person starts or says
yes to is held back, and no run is cut off: what it takes is known when it has answered."""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta

from desk import Desk, now
from root import Root, RootError

SETTING = "usage"
KEEP_DAYS = 400
SHOWN_DAYS = 30
RUNS = "run-%"  # the chats automations run in (runner.py: chat_of)
FIELDS = ("read", "cached", "written")
SUMS = "sum(read) as read, sum(cached) as cached, sum(written) as written, sum(read + written) as tokens, sum(usd) as usd, count(*) as answers"
RAN = "from usage join runs on usage.owner = 'run-' || runs.id"


class Usage:
    def __init__(self, desk: Desk) -> None:
        self._desk = desk

    def add(self, app: str, chat: str, owner: str, agent: str, model: str, session: str, fresh: bool, used) -> None:
        """One answer. Of a session that went on from before anybody counted, the first number says nothing about the
        answer alone: it is where the counting begins."""
        took = {**{field: getattr(used, field) for field in FIELDS}, "usd": used.usd}
        if used.whole and session:
            took = self._since(agent, session, took, fresh)
        if took and (took["read"] or took["written"]):
            self._desk.run("insert into usage (time, app, chat, owner, agent, model, read, cached, written, usd) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                           now(), app, chat, owner, agent, model, took["read"], took["cached"], took["written"], took["usd"])
        self._desk.run("delete from usage where time < ?", (date.today() - timedelta(days=KEEP_DAYS)).isoformat())

    def _since(self, agent: str, session: str, whole: dict, fresh: bool) -> dict | None:
        """What came on top since the last answer of this session. A count that fell began anew: all of it is new."""
        before = next(iter(self._desk.rows("select * from usage_sessions where agent = ? and session = ?", agent, session)), None)
        self._desk.run("insert or replace into usage_sessions (agent, session, read, cached, written, usd) values (?, ?, ?, ?, ?, ?)",
                       agent, session, *(whole[field] for field in FIELDS), whole["usd"])
        if before is None:
            return whole if fresh else None
        if any(whole[field] < before[field] for field in FIELDS):
            return whole
        usd = None if whole["usd"] is None else max(0.0, whole["usd"] - (before["usd"] or 0.0))
        return {**{field: whole[field] - before[field] for field in FIELDS}, "usd": usd}

    def of_runs(self, numbers: list[int]) -> dict[int, dict]:
        """What these runs of automations took, by their number: {"tokens", "usd"}. Only those that are known."""
        marks = ", ".join("?" for _ in numbers)
        found = self._desk.rows(f"select owner, sum(read + written) as tokens, sum(usd) as usd from usage where owner in ({marks}) group by owner",
                                *(f"run-{number}" for number in numbers))
        return {int(row["owner"][4:]): {"tokens": row["tokens"], "usd": row["usd"]} for row in found}

    def automations_today(self) -> int:
        """The tokens everything took today that an automation started."""
        return self._desk.rows("select coalesce(sum(read + written), 0) as n from usage where owner like ? and time >= ?", RUNS, date.today().isoformat())[0]["n"]

    def shown(self, days: int = SHOWN_DAYS) -> dict:
        """What a page shows of the last days: all of it by day, by app, by agent, and by automation."""
        since = (date.today() - timedelta(days=days - 1)).isoformat()
        by = lambda what: self._desk.rows(f"select {what} as name, {SUMS} from usage where time >= ? group by {what} order by tokens desc", since)  # noqa: E731
        return {"since": since, "days": self._desk.rows(f"select substr(time, 1, 10) as day, {SUMS} from usage where time >= ? group by day order by day", since),
                "apps": by("app"), "agents": by("agent"),
                "automations": self._desk.rows(f"select runs.automation as name, {SUMS}, count(distinct runs.id) as runs {RAN} where time >= ? group by name order by tokens desc", since)}


def limit_of(root: Root) -> int:
    """How many tokens the automations may take a day before those that run by themselves ask. 0: no limit."""
    try:
        return max(0, int((root.setting(SETTING) or {}).get("limit") or 0))
    except (TypeError, ValueError):
        return 0


def reached(root: Root, desk: Desk) -> bool:
    limit = limit_of(root)
    return bool(limit) and Usage(desk).automations_today() >= limit


def view(root: Root) -> dict:
    kept = Usage(Desk(root.folder))
    return {**kept.shown(), "limit": limit_of(root), "today": kept.automations_today(), "date": datetime.now().date().isoformat()}


def _line(row: dict, name: str) -> str:
    usd = f", about {row['usd']:.2f} USD" if row["usd"] is not None else ""
    return f"  {name}: {row['tokens']:,} tokens{usd}"


def usage(root: Root, args) -> None:
    """Shows what the agents used up in the last days; with --limit, sets how much the automations may take a day."""
    if args.limit is not None:
        if args.limit < 0:
            raise RootError("A limit is a number of tokens a day, or 0 for none")
        root.keep(SETTING, {"limit": args.limit})
    shown = view(root)
    if args.json:
        return print(json.dumps(shown, ensure_ascii=False))
    print(f"Since {shown['since']}:" if shown["days"] else "No agent has answered yet since efex counts.")
    for heading, rows in (("By app", shown["apps"]), ("By agent", shown["agents"]), ("By automation", shown["automations"])):
        if rows:
            print("\n".join((heading, *(_line(row, row["name"]) for row in rows))))
    limit = f"at {shown['limit']:,} tokens a day those that run by themselves ask first" if shown["limit"] else "no limit (set one: usage --limit 5000000)"
    print(f"Automations today: {shown['today']:,} tokens, {limit}")


def _options(p) -> None:
    p.add_argument("--limit", type=int, help="tokens the automations may take a day; then those that run by themselves ask in the inbox first. 0: no limit")
    p.add_argument("--json", action="store_true", help="say it as JSON, for a page")


GUIDE = {"usage": ("what the agents used up in the last 30 days by app, agent and automation, and the limit a day for automations", "usage --limit 5000000", usage)}
OPTIONS = {"usage": _options}
