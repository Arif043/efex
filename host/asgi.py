"""The host as an ASGI application (FastAPI): people sign in with an account, the pages and the API of every
app are served. It only turns HTTP into core.Request and replies back into HTTP."""
import json
import re
import tempfile
from pathlib import Path

import anyio
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, StreamingResponse
from starlette.background import BackgroundTask
from starlette.concurrency import iterate_in_threadpool, run_in_threadpool

from . import api, core, hooks
from .access import AGENT, Cookies, host_name
from .accounts import Accounts, Throttle
from .asgi_auth import Auth, First
from .asgi_processes import Running
from .asgi_users import Users
from .contract import HostError
from .host import Host
from .core import ERRORS, event_line
from .processes import Processes
from .static import TYPES, content_type, entry_page, first_bytes, shared_file, static_file

PAGES = Path(__file__).resolve().parent / "web"
IN_MEMORY = 1_000_000
PIECE = 64 * 1024
POLICY = ("default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; "
          "frame-src 'self' blob:; object-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
HEADERS = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "Content-Security-Policy": POLICY,
           "Cache-Control": "no-store"}


def _file(file: Path | None):
    if file is None:
        return JSONResponse({"error": "Not found"}, 404)
    return FileResponse(file, media_type=content_type(TYPES[file.suffix]), headers={"Cache-Control": "no-cache"})


async def _body(request: Request):
    """The body on disk once it is large, so a file of any size passes without filling the memory."""
    held = tempfile.SpooledTemporaryFile(max_size=IN_MEMORY)
    async for piece in request.stream():
        held.write(piece)
    length = held.tell()
    held.seek(0)
    return held, length


def _pieces(part: core.FilePart, start: int = 0, length: int | None = None):
    with part.path.open("rb") as source:
        source.seek(start)
        limited = first_bytes(source, part.size - start if length is None else length)
        while piece := limited.read(PIECE):
            yield piece


def _range(asked: str, size: int) -> tuple[int, int] | None:
    """First and last byte of 'bytes=a-b', 'bytes=a-' or 'bytes=-n' (one range only), or None if that is not one."""
    found = re.fullmatch(r"\s*bytes=(\d*)-(\d*)\s*", asked or "")
    if not found or not size or found.group(1) == found.group(2) == "":
        return None
    first, last = found.groups()
    if first == "":
        return max(size - int(last), 0), size - 1
    if int(first) >= size:
        return None
    return int(first), min(int(last), size - 1) if last else size - 1


def _played(part: core.FilePart, asked: str):
    """Sound or video, as a player asks for it: the range it names (206), or the whole with word that ranges may come."""
    kind, size = content_type(part.kind), part.size
    if not asked:
        return StreamingResponse(_pieces(part), media_type=kind, headers={"Content-Length": str(size), "Accept-Ranges": "bytes"})
    span = _range(asked, size)
    if span is None:
        return PlainTextResponse("", 416, headers={"Content-Range": f"bytes */{size}"})
    first, last = span
    return StreamingResponse(_pieces(part, first, last - first + 1), 206, media_type=kind,
                             headers={"Content-Length": str(last - first + 1), "Content-Range": f"bytes {first}-{last}/{size}",
                                      "Accept-Ranges": "bytes"})


async def _lines(first, reply: core.Events):
    """The events of an agent as they arrive. Ends the agent's turn when the reader has gone."""
    try:
        if first is not None:
            yield event_line(first)
        async for event in iterate_in_threadpool(reply.events):
            yield event_line(event)
    finally:
        with anyio.CancelScope(shield=True):
            await run_in_threadpool(reply.events.close)
            await run_in_threadpool(reply.after)


async def _news(host: Host):
    """What changed, for an open page: one line per app that has something new."""
    yield b": listening\n\n"
    async for place in host.changes.listen():
        yield b": still here\n\n" if place is None else f"data: {json.dumps({'place': place})}\n\n".encode()


def _changes(host: Host, request: Request):
    headers = {name.lower(): value for name, value in request.headers.items()}
    if host.who(headers, "GET") is None:
        return JSONResponse({"error": "Sign in first."}, 401)
    return StreamingResponse(_news(host), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"})


async def _answer(reply, asked_range: str = ""):
    if isinstance(reply, core.Json):
        return JSONResponse(reply.data, reply.status)
    if isinstance(reply, core.FilePart) and reply.played:
        return _played(reply, asked_range)
    if isinstance(reply, core.FilePart):
        return StreamingResponse(_pieces(reply), media_type=content_type(reply.kind), headers={"Content-Length": str(reply.size)})
    first = await run_in_threadpool(next, reply.events, None)  # an error before the first event is still JSON
    return StreamingResponse(_lines(first, reply), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"})


async def _api(host: Host, accounts: Accounts, mount, path: str, request: Request):
    headers = {name.lower(): value for name, value in request.headers.items()}
    who = host.who(headers, request.method)
    if who is None:
        return JSONResponse({"error": "Sign in first."}, 401)
    held, length = await _body(request)
    asked = core.Request(request.method, path, dict(request.query_params), headers, held, length,
                         lambda: json.loads(held.read() or b"{}"), who != AGENT and accounts.is_admin(who), who)
    try:
        return await _answer(await run_in_threadpool(api.handle, host, mount, asked), headers.get("range", ""))
    except ERRORS as error:
        return JSONResponse({"error": str(error)}, 400)
    finally:
        held.close()


async def _hook(host: Host, mount, path: str, request: Request):
    """A webhook of an app: anybody may call it, so no more of the call is read than a webhook may hold."""
    body = b""
    async for piece in request.stream():
        body += piece
        if len(body) > hooks.MAX_BODY:
            break
    call = {"method": request.method, "path": path, "headers": {name.lower(): value for name, value in request.headers.items()},
            "query": dict(request.query_params)}
    reply = await run_in_threadpool(host.hooks.answer, host, mount, call, body)
    look = BackgroundTask(host.wake, mount) if reply.status < 400 else None  # what the call brought goes on at once
    kind = PlainTextResponse if isinstance(reply.body, str) else JSONResponse
    return kind(reply.body, reply.status, background=look)


async def _routed(host: Host, accounts: Accounts, path: str, request: Request):
    found = host.find(path)
    if found is None:
        return _file(None)
    mount, rest = found
    if rest == "api/events/wake" and request.method == "POST":
        woken = await run_in_threadpool(host.woken, mount, request.query_params.get("key", ""))
        return JSONResponse({"woken": woken or 0}, 200 if woken is not None else 403)
    if rest.startswith("hooks/") and host.hooks:
        return await _hook(host, mount, rest[6:], request)
    if rest.startswith("api/"):
        return await _api(host, accounts, mount, rest[4:], request)
    if request.method != "GET":
        return JSONResponse({"error": "Unknown path"}, 404)
    shared, file = shared_file(rest)
    if shared:
        return _file(file)
    file = static_file(mount.app.static, rest)
    if file is None and _navigated(request) and (page := entry_page(mount.app.static, rest)) is not None:
        return HTMLResponse(page, headers={"Cache-Control": "no-cache"})
    return _file(file)


def _navigated(request: Request) -> bool:
    """Whether a browser opens the address as a page, not a script or a picture that asks for a file."""
    mode = request.headers.get("sec-fetch-mode")
    return mode == "navigate" if mode else "text/html" in request.headers.get("accept", "")


def _plain_errors(app: FastAPI) -> None:
    """Errors in the one shape every page of a host reads: {"error": text}."""
    app.add_exception_handler(HostError, lambda _, error: JSONResponse({"error": str(error)}, 400))
    app.add_exception_handler(HTTPException, lambda _, error: JSONResponse({"error": error.detail}, error.status_code))
    app.add_exception_handler(RequestValidationError, lambda *_: JSONResponse({"error": "Something is missing or has the wrong form."}, 400))


def _policy(host: Host) -> str:
    """A page talks to this host only, and to the servers the contracts of its apps name (connect)."""
    others = sorted({origin for mount in list(host.mounts.values()) for origin in mount.app.connect})
    return f"{POLICY}; connect-src 'self' {' '.join(others)}" if others else POLICY


def _guarded(app: FastAPI, host: Host, cookies: Cookies) -> None:
    """Every answer says what a browser may do with it."""
    @app.middleware("http")
    async def guarded(request: Request, proceed):
        response = await proceed(request)
        response.headers.setdefault("Content-Security-Policy", _policy(host))
        for name, value in HEADERS.items():
            response.headers.setdefault(name, value)
        if host_name({"host": request.headers.get("host", "")}) in cookies.public:  # came through TLS
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response


def asgi_app(host: Host, accounts: Accounts, cookies: Cookies, first: str = "") -> FastAPI:
    """first: the key of the link that makes the first account (asgi_auth.First); without one, only the command line does."""
    app = FastAPI(title="host", docs_url=None, redoc_url=None, openapi_url=None)
    _plain_errors(app)
    _guarded(app, host, cookies)
    throttle = Throttle()
    app.include_router(Auth(accounts, cookies, throttle, First(first)).router())
    app.include_router(Users(accounts, cookies, throttle).router())
    app.include_router(Running(host, accounts, Processes(host)).router())
    app.add_api_route("/health", lambda: {"ok": True}, methods=["GET"])
    app.add_api_route("/login", lambda: _file(PAGES / "login.html"), methods=["GET"])
    app.add_api_route("/login.js", lambda: _file(PAGES / "login.js"), methods=["GET"])

    @app.get("/spotlight")
    async def spotlight(request: Request, text: str = "", language: str = "", within: bool = False):
        """What Spotlight finds for the words, on every page of the host alike. The composer of the host says what
        that is (Host.finder); without one, nothing."""
        user = host.who({name.lower(): value for name, value in request.headers.items()}, "GET")
        if user is None:
            return JSONResponse({"error": "Sign in first."}, 401)
        found = await run_in_threadpool(host.finder, text[:200], language[:20], user, within) if host.finder and text.strip() else []
        return {"items": found}

    @app.get("/changes")
    def changes(request: Request):
        return _changes(host, request)

    @app.api_route("/{path:path}", methods=["GET", "POST"])
    async def routed(path: str, request: Request):
        return await _routed(host, accounts, path, request)

    return app
