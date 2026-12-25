"""Talk to coding agents (Claude Code, Codex, Pi) from a program. Python standard library only.

    from host.agents import AgentChat, ClaudeCode, Codex, Pool
    chat = AgentChat([ClaudeCode(("Read",)), Codex()], Pool(), Path.cwd())
    for event in chat.stream("claude", "What is in this folder?", chat="c1", model="sonnet"):
        print(event.kind, event.text)
"""
from .agent import DEFAULT, Agent, Brief, Model
from .chat import AgentChat
from .claude_code import ClaudeCode
from .codex import Codex
from .events import AGENT, ASK, DONE, ERROR, FRESH, GATE, HANDED, LIMIT, SESSION, TEXT, TOOL, USED, AgentError, Event
from .live import IDLE_SECONDS, Conversation, Pool, Running
from .pi import Pi
from .router import AUTO, RoundRobin
from .usage import Used

KINDS = (ClaudeCode, Codex, Pi)  # every kind of agent there is: the one place that names them

__all__ = ["AGENT", "ASK", "AUTO", "DEFAULT", "DONE", "ERROR", "FRESH", "GATE", "HANDED", "IDLE_SECONDS", "LIMIT", "RoundRobin", "SESSION", "TEXT", "TOOL", "USED", "Used", "Agent",
           "AgentChat", "AgentError", "Brief", "ClaudeCode", "KINDS", "Codex", "Conversation", "Event", "Model",
           "Pi", "Pool", "Running"]
