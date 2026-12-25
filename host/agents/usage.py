"""What an answer took, in one shape for every agent: tokens, and what they would cost where the agent says so.

    read:    every token the model was given, also those it had in its cache
    cached:  how many of them came out of the cache, which costs a fraction
    written: every token the model wrote
    usd:     what the agent reckons this costs by the prices of the API, or None if it names no price
    whole:   the numbers are those of the whole session so far, not of this answer alone. Claude Code and Codex count
             so, also when a later process goes on with the session: whoever adds up takes the difference.

It is the agent's own estimate and no bill: with a subscription nothing of it is paid by the token."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Used:
    read: int = 0
    cached: int = 0
    written: int = 0
    usd: float | None = None
    whole: bool = False


def _count(data: dict, *names: str) -> int:
    return sum(int(data.get(name) or 0) for name in names)


def of_claude(data: dict) -> Used | None:
    """From the line that ends an answer. By model, so the work of its subagents is in it."""
    models = [one for one in (data.get("modelUsage") or {}).values() if isinstance(one, dict)]
    if not models:
        return None
    read = sum(_count(one, "inputTokens", "cacheReadInputTokens", "cacheCreationInputTokens") for one in models)
    usd = data.get("total_cost_usd")
    return Used(read, sum(_count(one, "cacheReadInputTokens") for one in models), sum(_count(one, "outputTokens") for one in models),
                float(usd) if isinstance(usd, (int, float)) else None, True)


def of_codex(data: dict) -> Used | None:
    """Codex names no price. What it read from its cache is part of its input tokens."""
    used = data.get("usage") or {}
    return Used(_count(used, "input_tokens"), _count(used, "cached_input_tokens"), _count(used, "output_tokens"), None, True) if used else None


def of_pi(message: dict) -> Used | None:
    """Pi says it with every message of an answer, for that message alone."""
    used = message.get("usage") or {}
    usd = (used.get("cost") or {}).get("total")
    return Used(_count(used, "input", "cacheRead", "cacheWrite"), _count(used, "cacheRead"), _count(used, "output"),
                float(usd) if isinstance(usd, (int, float)) else None) if used else None
