"""hostkit: show a skill in a browser through its contract, app.json. One host serves one app or many.

The host knows a skill only by that file and by its command line. See README.md."""
from .attachments import Attachments
from .cli import Cli
from .contract import App, HostError, Route, load
from .events import Cursors, Event, Pump, Subscriber
from .run import host_of, mounted, serve
from .server import Host, Mounted, make_handler
from .speech import Transcriber, local_transcriber

__all__ = ["App", "Attachments", "Cli", "Cursors", "Event", "Host", "Pump", "Subscriber", "HostError", "Mounted", "Route", "Transcriber", "host_of", "load",
           "local_transcriber", "make_handler", "mounted", "serve"]
