"""Runs at the start of every Python process the host starts for an app, its agents' included: the host puts this
folder on their path. An exception nobody caught goes to the record of the workspace as an error, with where it
was raised, and is then shown as it always is. The app does nothing for it and knows nothing of it. Without a
host ($EFEX_LOG) nothing changes."""
import json
import os
import sys
import traceback

_shown = sys.excepthook


def _noted(kind, error, trace) -> None:
    if not issubclass(kind, KeyboardInterrupt):
        source = os.path.basename(sys.argv[0] or "python").removesuffix(".py")
        entry = {"level": "error", "source": source, "text": "".join(traceback.format_exception(kind, error, trace)).strip()}
        try:
            with open(os.environ["EFEX_LOG"], "a", encoding="utf-8") as spool:
                spool.write(json.dumps(entry) + "\n")
        except OSError:
            pass  # noting it never stands in the way of showing it
    _shown(kind, error, trace)


if os.environ.get("EFEX_LOG") and not os.environ.get("EFEX_STDERR"):  # a worker's standard error is kept as it is
    sys.excepthook = _noted
