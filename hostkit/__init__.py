"""hostkit: show a skill in a browser through its contract, app.json. One host serves one app or many.

The host knows a skill only by that file and by its command line. See README.md."""
from .attachments import Attachments
from .cli import Cli
from .contract import App, HostError, Route, load
from .accounts import Accounts
from .events import Cursors, Event, Pump, Subscriber
from .host import Host, Mounted
from .listen import Listen
from .run import host_of, mounted, serve
from .server import make_handler
from .speech import Transcriber, local_transcriber

__version__ = "0.1.0"

__all__ = ["Accounts", "App", "Attachments", "Cli", "Cursors", "Event", "Host", "Pump", "Subscriber", "HostError", "Listen", "Mounted", "Route", "Transcriber", "host_of", "load",
           "local_transcriber", "make_handler", "mounted", "serve"]
