# Everyone who signs in shares the same data and agents

> An account lets a person in, but it separates nothing: all accounts see and change the same data, and the agents run as one user.

Part of: [[Signing in and security]]

What an account does not give:

- **No data of one's own.** Everyone who signs in sees and changes the same data of the root.
- **No agents of one's own.** The agents run as the one user who started the host, with that user's sign-in to
  Claude Code or Codex. The service, too, runs as the user who installed it, because the agents need that user's
  sign-in.

**For a team.** Give the agents API keys of the organisation, `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` in the
service's environment, instead of one person's subscription.

**Say it first.** Before setting a host up for several people or on a server, tell the user that everyone who
signs in shares the same data and the same agents. Each person still gets an account of their own.

## See also

- [[Nobody uses a host without an account]] — one account per person all the same
- [[Where a host stands decides what must be in front of it]] — how others reach the host
- [[The service keeps the host running]] — as which user the host runs
- [[The agents kit talks to Claude Code, Codex and Pi alike]] — the agents that run under that sign-in

Source: host/README.md, "Signing in, and where a host may stand" (paragraph "What an account does not give"); README.md, "The service" (first list and "Several people, or a server")
