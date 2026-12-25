"""What runs beside the host for its apps, for a page: an administrator sees the processes with what they take
of the computer, ends one and starts a worker again (processes.py). Lies at /processes, above every app."""
from dataclasses import dataclass

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from .accounts import Accounts
from .access import AGENT
from .host import Host
from .processes import Processes


class Named(BaseModel):
    app: str = Field(max_length=200)                # the prefix the app is mounted under, "" for the one at the root
    kind: str = Field(default="worker", max_length=16)   # "worker" or "agent"
    name: str = Field(default="", max_length=31)    # of a worker: what its app calls it; an app with one needs none
    chat: str = Field(default="", max_length=64)    # of an agent: the chat it answers in
    helper: str = Field(default="", max_length=64)  # of an agent: the subagent it is, "" for the app's main agent


@dataclass(frozen=True)
class Running:
    host: Host
    accounts: Accounts
    processes: Processes

    def _admin(self, request: Request) -> str:
        """Who asks. Only an administrator: a process may say whom an agent works for. A change counts only if a
        page of this host sent it (access.py), and never from an agent: none ends another."""
        headers = {name.lower(): value for name, value in request.headers.items()}
        name = self.host.who(headers, request.method)
        if name is None:
            raise HTTPException(401, "Sign in first.")
        if name == AGENT or not self.accounts.is_admin(name):
            raise HTTPException(403, "Only an administrator sees what runs.")
        return name

    def listed(self, request: Request) -> dict:
        self._admin(request)
        return self.processes.listed()

    def stop(self, body: Named, request: Request) -> dict:
        return self.processes.stop(body.model_dump(), self._admin(request))

    def start(self, body: Named, request: Request) -> dict:
        return self.processes.start(body.model_dump(), self._admin(request))

    def router(self) -> APIRouter:
        router = APIRouter(prefix="/processes")
        router.add_api_route("", self.listed, methods=["GET"])
        router.add_api_route("/stop", self.stop, methods=["POST"])
        router.add_api_route("/start", self.start, methods=["POST"])
        return router
