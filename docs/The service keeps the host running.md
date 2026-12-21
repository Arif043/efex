# The service keeps the host running

> `service install` makes the host of a root a service of the computer, so the dashboard comes up at every sign-in and again when it fell.

Part of: [[The dashboard]]

efex is meant to run all the time: automations react to events only while the host runs, and a conversation
with an app's agent stays open only inside it.

```bash
efex.py --root <root> service install [--port 8400]   # start now and at every sign-in
efex.py --root <root> service status                  # whether it runs
efex.py --root <root> service remove                  # stop it and take it out
```

How it runs:

- **macOS** through launchd (`~/Library/LaunchAgents/com.efex-….plist`), **Linux** through systemd of the
  user (`~/.config/systemd/user/efex-….service`). One service per root.
- **As the user who installed it**, because the agents need that user's sign-in to Claude Code and Codex, and
  with the `PATH` of the shell that installed it. Install it again after one of them moved.
- **Started with uv**, which brings FastAPI, uvicorn and what the vault seals with (`requirements.txt`).
  What it prints goes to `efex.log` in the root.
- On Linux a service of the user ends when they sign out; `loginctl enable-linger <user>` keeps it.
- After a new version of efex, `service install` again. At every start the host writes its blocks of
  `AGENTS.md` and the subagents again.
- `--bind <address>` and `--public-name <name>` work as for `web`, for a VPN or a reverse proxy.

Without the service, `web` serves until it is stopped:
`uv run --python 3.14 --with-requirements requirements.txt python scripts/efex.py --root <root> web`.
Without any host, `ask` still works from a terminal: it starts the app's agent itself, each `ask` on its own.

## See also

- [[efex holds no state of its own]] — why after moving efex the service is installed again
- [[Automations start on events, by the clock or by hand]] — what needs the running host
- [[Kept chats go on without a reader]] — conversations that live in the host
- [[Where a host stands decides what must be in front of it]] — `--bind` and `--public-name`
- [[Setting up a workspace takes five steps]] — the service is the last step

Source: README.md, "The service"; `efex.py service --help`; lib/service.py (docstring)
