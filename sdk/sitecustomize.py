"""Runs at the start of every Python process the host starts for an app, its agents' included: the host puts this
folder on their path. An exception nobody caught goes to the record of the workspace as an error, with where it
was raised, and is then shown as it always is. Without a host ($AIOS_LOG) nothing changes."""
import os
import sys
import traceback

from aioskit import log

_shown = sys.excepthook


def _noted(kind, error, trace) -> None:
    if not issubclass(kind, KeyboardInterrupt):
        source = os.path.basename(sys.argv[0] or "python").removesuffix(".py")
        log.write("error", "".join(traceback.format_exception(kind, error, trace)).strip(), source)
    _shown(kind, error, trace)


if os.environ.get(log.FILE) and not os.environ.get("AIOS_STDERR"):  # a worker's standard error is kept as it is
    sys.excepthook = _noted
