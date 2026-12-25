"""The chat of an app: the agents (agents/), told by the contract what the app is and how its command line is called."""
from __future__ import annotations

import re
from pathlib import Path

from .agents import KINDS, TOOL, AgentChat, Brief, Event, Pool

from .cli import Cli
from .contract import App, HostError
from .instructions import placed
from .subagents import subagents


def open_lines(app: App, cli: Cli) -> list[str]:
    """The lines of the app's check that count as open work. None if the check passes, is not named or breaks:
    a check that breaks never traps anyone."""
    if not app.check:
        return []
    try:
        done = cli.call(list(app.check))
    except Exception:  # noqa: BLE001
        return []
    return [] if done.returncode == 0 else [line for line in done.stdout.splitlines() if line.strip() and re.search(app.check_lines, line)]


def open_work(app: App, cli: Cli, before: frozenset = frozenset()) -> str:
    """The check of the contract, as a message for the agent. Empty if nothing is open. before: lines that were
    open already and are left out."""
    return worded(app, [line for line in open_lines(app, cli) if line not in before])


def worded(app: App, lines: list[str]) -> str:
    """Open lines of the app's check, as a message for the agent. Empty if there are none."""
    return f"{app.title} check reports {len(lines)} open point(s):\n" + "\n".join(lines) + f"\n{app.advice}" if lines else ""


class Gate:
    """What the agent is told after its answer. An app whose check is "fresh" has open points that are normal
    (a note nobody linked yet): there the agent is told only what was not open when the user's message came,
    so it mends what its answer caused and is not sent after what people left."""

    def __init__(self, app: App, cli: Cli) -> None:
        self._app, self._cli, self._before = app, cli, frozenset()

    def look(self) -> None:
        """Called when a message of the user comes: notes what is open now."""
        self._before = frozenset(open_lines(self._app, self._cli)) if self._app.check_fresh else frozenset()

    def __call__(self) -> str:
        return open_work(self._app, self._cli, self._before)


WAIT_MS = "900000"  # how long an agent waits for work it handed over: a quarter of an hour


def _patience(app: App, helpers: dict) -> dict:
    """An agent that hands work over waits for it: a subagent runs in sight, not behind its back, and a
    command that asks another app's agent is not cut off after two minutes."""
    waits = {"BASH_DEFAULT_TIMEOUT_MS": WAIT_MS, "BASH_MAX_TIMEOUT_MS": WAIT_MS} if app.delegates else {}
    return {**waits, **({"CLAUDE_CODE_DISABLE_BACKGROUND_TASKS": "1"} if helpers else {})}


def _home(app: App, workdir: Path, told: dict) -> Path:
    """The folder the agent starts in, with the app's instructions written into it."""
    home = workdir / app.agent_folder if app.agent_folder else workdir
    if app.instructions:
        placed(home, app.instructions.format(**told))
    return home


def helper_chat(app: App, workdir: Path, pool: Pool, name: str, markers: tuple = (), closed=tuple) -> AgentChat:
    """One subagent of the app as an agent of its own, for work the app orders for it directly (orders.py). It may
    read and use what the contract and its own head name, and never calls the app's command line: what it reports
    is put where it belongs by the app."""
    definition = subagents(app.folder, app.subagents).get(name)
    if definition is None:
        raise HostError(f"The app {app.name} has no subagent '{name}'")
    tools = dict.fromkeys((*app.tools, *(tool for tool in definition.get("tools", []) if tool != "Bash")))
    told = definition["prompt"].rstrip() + "\n\n"  # its role, as the skill defines it, stands before the task
    brief = Brief(tools=tuple(tools), network=True, markers=tuple(markers), closed=closed)
    return AgentChat([kind.briefed(brief) for kind in KINDS], pool, workdir, preamble=lambda: told)


def agent_chat(app: App, cli: Cli, workdir: Path, pool: Pool, address: dict | None = None, markers: tuple = (),
               closed=tuple) -> AgentChat:
    """The app's agent may call the app's command line and read without a question, and use what the contract
    adds: further tools, and subagents it may hand work to. It writes only inside the working directory. What that
    means for each kind of agent, the kind says itself (agents/). No agent's own stop hook is relied on: the
    service runs the check itself.
    address: HOST_URL and HOST_TOKEN of the host. Only an app that delegates gets them: its command line reaches
    the other apps through the host. Every app's commands reach the network, as a Claude agent's always do: an
    app's command line asks its website or searches free pictures (a Codex sandbox would cut it off otherwise).
    markers: names of files that mark the folder the apps are composed in: what stands in the instruction files
    from there down reaches the agent.
    closed: gives the folders and files the agent may not read, e.g. those of the other apps."""
    call, helpers = cli.quoted(), subagents(app.folder, app.subagents)
    fixed = {**({app.env: str(workdir)} if app.env else {}), **(address or {} if app.delegates else {}), **_patience(app, helpers)}
    env = lambda: {**cli.environment(), **fixed}  # noqa: E731  the secrets as they are when an agent starts

    def tidy(event: Event) -> Event:  # tool lines without the long paths of command and skill
        if event.kind != TOOL:
            return event
        return Event(TOOL, event.text.replace(call, app.name).replace(f"{app.folder}/", ""))

    gate, told = Gate(app, cli), {"skill": app.folder, "workdir": workdir, "call": call}
    home = _home(app, workdir, told)
    brief = Brief(call, app.tools, helpers, app.folder / app.subagents if app.subagents else None, True,
                  tuple(markers), () if home == workdir else (workdir,), closed)
    return AgentChat([kind.briefed(brief) for kind in KINDS], pool, home, tidy=tidy,
                     env=env, gate=gate, before=gate.look)
