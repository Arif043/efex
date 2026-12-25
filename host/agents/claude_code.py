"""Claude Code without a terminal: one process per conversation, messages as JSON lines."""
from __future__ import annotations

import json
from pathlib import Path

from .agent import DEFAULT, Agent, Brief, Model, failure, json_line
from .events import ASK, DONE, LIMIT, SESSION, TEXT, TOOL, USED, Event
from .usage import of_claude

# Aliases follow the newest model of each line, so the list does not age with every release.
MODELS = (Model(DEFAULT, "Default"), Model("fable", "Fable"), Model("opus", "Opus"),
          Model("sonnet", "Sonnet"), Model("haiku", "Haiku"))


def tool_text(name: str, given: dict) -> str:
    detail = given.get("command") or given.get("file_path") or given.get("pattern") or ""
    return f"{name}: {detail}" if detail else name


class ClaudeCode(Agent):
    name, label, logo, keeps_running, asks = "claude", "Claude Code", "claude", True, True
    get, sign_in = "https://code.claude.com/docs", "claude auth login"
    instructions, shelf, quick = "CLAUDE.md", (".claude/agents", ".md"), "haiku"

    @classmethod
    def briefed(cls, brief: Brief) -> "ClaudeCode":
        """It may run the one command line and read without a question, use the tools named and hand work to
        the helpers. Everything else it asks for."""
        runs = (f"Bash({brief.call} *)",) if brief.call else ()
        allowed = dict.fromkeys((*runs, "Read", "Glob", "Grep", *brief.tools, *(f"Agent({name})" for name in brief.helpers)))  # each once
        return cls(tuple(allowed), subagents=brief.helpers, closed=brief.closed)

    @classmethod
    def lend(cls, folder: Path, helpers: dict, home: Path) -> list:
        """A link to the skill's own file, so it follows the skill. A file somebody wrote there is left."""
        put = []
        for name in helpers:
            link = home / cls.shelf[0] / f"{name}{cls.shelf[1]}"
            link.parent.mkdir(parents=True, exist_ok=True)
            if link.is_symlink():
                link.unlink()
            if not link.exists():
                link.symlink_to(folder / f"{name}.md")
                put.append(link)
        return put

    def __init__(self, allowed_tools: tuple[str, ...] = (), binary: str = "claude",
                 models: tuple[Model, ...] = MODELS, subagents: dict | None = None, closed=tuple) -> None:
        """allowed_tools: what runs without a question, e.g. "Read" or "Bash(python3 tool.py *)".
        Everything else is asked on stdout and answered on stdin.
        subagents: who this agent may hand work to, name -> {"description", "prompt", "tools": [...], …}.
        closed: gives the folders and files it may not read, whatever else is allowed. Its file tools keep to that;
        a command that would read them is asked for like any other."""
        super().__init__(binary)
        self._allowed, self._models, self._subagents, self._closed = tuple(allowed_tools), models, subagents or {}, closed

    def signed_in(self) -> bool | None:
        done = self.asked("auth", "status")
        said = json_line(done.stdout.replace("\n", " ")).get("loggedIn") if done else None
        return said if isinstance(said, bool) else None  # an older one does not know the question

    def models(self) -> tuple[Model, ...]:
        return self._models

    def _spoken(self) -> list[str]:
        """How it is started without a terminal, whatever it may do: messages in and events out as lines of JSON."""
        return [self._binary, "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages"]

    def speaking(self, model: str) -> list[str]:
        argv = [*self._spoken(), "--tools", "", "--no-session-persistence"]  # no tool at all, and no session on the disk
        return [*argv, "--model", model] if self.checked(model) else argv

    def command(self, session: str, model: str) -> list[str]:
        argv = [*self._spoken(), "--permission-mode", "manual", "--permission-prompt-tool", "stdio"]
        if self.checked(model):
            argv += ["--model", model]
        if session:
            argv += ["--resume", session]
        if self._subagents:
            argv += ["--agents", json.dumps(self._subagents)]
        argv += ["--allowedTools", *self._allowed] if self._allowed else []
        shut = [rule for path in self._closed() for rule in (f"Read(/{path})", f"Read(/{path}/**)")]  # one more slash: from the root of the disk
        return [*argv, "--disallowedTools", *shut] if shut else argv

    def encode(self, message: str) -> str:
        return json.dumps({"type": "user", "message": {"role": "user", "content": message}}) + "\n"

    def events(self, line: str) -> list[Event]:
        data = json_line(line)
        kind = data.get("type")
        if kind == "system" and data.get("subtype") == "init":
            return [Event(SESSION, data.get("session_id", ""))]
        if kind == "stream_event":
            return self._delta(data.get("event") or {})
        if kind == "control_request":
            return self._ask(data)
        if kind == "assistant":
            return self._tools((data.get("message") or {}).get("content") or [])
        if kind == "rate_limit_event" and (data.get("rate_limit_info") or {}).get("status") == "rejected":
            return [Event(LIMIT, "Claude Code has reached its usage limit")]
        if kind == "result":
            used = of_claude(data)
            return [*([Event(USED, used=used)] if used else []), *self._failed(data), Event(DONE)]
        return []

    @staticmethod
    def _failed(data: dict) -> list[Event]:
        if not data.get("is_error"):
            return []
        text = str(data.get("result", ""))
        return [Event(LIMIT, text)] if data.get("api_error_status") == 429 else [failure(text)]

    @staticmethod
    def _ask(data: dict) -> list[Event]:
        request = data.get("request") or {}
        if request.get("subtype") != "can_use_tool":
            return []
        given = request.get("input") or {}
        return [Event(ASK, tool_text(request.get("tool_name", ""), given), str(data.get("request_id", "")),
                      json.dumps(given))]

    def reply(self, asked: Event, allow: bool, answers: dict | None = None) -> str:
        """answers: what the person said to the questions of AskUserQuestion, by the text of each question."""
        given = {**json.loads(asked.detail), **({"answers": answers} if answers else {})}
        answer = ({"behavior": "allow", "updatedInput": given} if allow
                  else {"behavior": "deny", "message": "The user said no."})
        response = {"subtype": "success", "request_id": asked.id, "response": answer}
        return json.dumps({"type": "control_response", "response": response}) + "\n"

    @staticmethod
    def _delta(event: dict) -> list[Event]:
        delta = event.get("delta") or {}
        if event.get("type") == "content_block_delta" and delta.get("type") == "text_delta":
            return [Event(TEXT, delta.get("text", ""))]
        return []

    @staticmethod
    def _tools(blocks: list) -> list[Event]:
        used = [b for b in blocks if isinstance(b, dict) and b.get("type") == "tool_use"]
        return [Event(TOOL, tool_text(b.get("name", ""), b.get("input") or {})) for b in used]
