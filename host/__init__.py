"""The host of aios: shows skills in a browser through their contracts, app.json, and runs their agents.

It knows a skill only by that file and by its command line. agents/ talks to the coding agents and knows
nothing of contracts or of HTTP. See README.md."""
from .attachments import Attachments
from .cli import Cli
from .contract import App, HostError, Route, load
from .accounts import Accounts
from .events import Cursors, Event, Pump, Subscriber
from .host import Host, Mounted
from .listen import Listen
from .run import host_of, mounted, serve
from .speech import Transcriber, local_transcriber

__all__ = ["Accounts", "App", "Attachments", "Cli", "Cursors", "Event", "Host", "Pump", "Subscriber", "HostError", "Listen", "Mounted", "Route", "Transcriber", "host_of", "load",
           "local_transcriber", "mounted", "serve"]
