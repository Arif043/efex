"""The chat of an app: agentkit, told by the contract what the app is and how its command line is called."""
from __future__ import annotations

import re
from pathlib import Path

from agentkit import TOOL, AgentChat, ClaudeCode, Codex, Event, Pool

from .cli import Cli
from .contract import App


def open_work(app: App, cli: Cli) -> str:
    """The check of the contract, as a message for the agent. Empty if nothing is open or the app names
    no check. A check that breaks never traps anyone."""
    if not app.check:
        return ""
    try:
        done = cli.call(list(app.check))
    except Exception:  # noqa: BLE001
        return ""
    lines = [line for line in done.stdout.splitlines() if line.strip() and re.search(app.check_lines, line)]
    if done.returncode == 0 or not lines:
        return ""
    return f"{app.title} check reports {len(lines)} open point(s):\n" + "\n".join(lines) + f"\n{app.advice}"


def agent_chat(app: App, cli: Cli, workdir: Path, pool: Pool, address: dict | None = None) -> AgentChat:
    """Claude Code may call the app's command line and read without a question. Codex writes only inside
    the working directory. Neither agent's own stop hook is relied on: the service runs the check itself.
    address: HOST_URL and HOST_TOKEN of the host. Only an app that delegates gets them, and with them
    the network for Codex: its command line reaches the other apps through the host."""
    env = {**({app.env: str(workdir)} if app.env else {}), **(address or {} if app.delegates else {})}
    call = cli.quoted()
    allowed = (f"Bash({call} *)", "Read", "Glob", "Grep")

    def tidy(event: Event) -> Event:  # tool lines without the long paths of command and skill
        if event.kind != TOOL:
            return event
        return Event(TOOL, event.text.replace(call, app.name).replace(f"{app.folder}/", ""))

    preamble = app.preamble.format(skill=app.folder, workdir=workdir, call=call)
    return AgentChat([ClaudeCode(allowed), Codex(network=app.delegates)], pool, workdir, tidy=tidy,
                     preamble=lambda: preamble, env=env, gate=lambda: open_work(app, cli))
