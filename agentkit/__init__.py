"""agentkit: talk to coding agents (Claude Code, Codex) from a program.

Python standard library only, no dependency on the skill it ships with: copy the folder.

    from agentkit import AgentChat, ClaudeCode, Codex, Pool
    chat = AgentChat([ClaudeCode(("Read",)), Codex()], Pool(), Path.cwd())
    for event in chat.stream("claude", "What is in this folder?", chat="c1", model="sonnet"):
        print(event.kind, event.text)
"""
from .agent import DEFAULT, Agent, Model
from .chat import AgentChat
from .claude_code import ClaudeCode
from .codex import Codex
from .events import AGENT, ASK, DONE, ERROR, FRESH, GATE, LIMIT, SESSION, TEXT, TOOL, AgentError, Event
from .live import IDLE_SECONDS, Conversation, Pool, Running
from .router import AUTO, RoundRobin

__version__ = "1.0.0"

__all__ = ["AGENT", "ASK", "AUTO", "DEFAULT", "DONE", "ERROR", "FRESH", "GATE", "IDLE_SECONDS", "LIMIT", "RoundRobin", "SESSION", "TEXT", "TOOL", "Agent",
           "AgentChat", "AgentError", "ClaudeCode", "Codex", "Conversation", "Event", "Model",
           "Pool", "Running"]
