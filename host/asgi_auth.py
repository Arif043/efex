"""Signing in and out of a host. Lies at /auth/, above every app."""
import hmac
import threading
from dataclasses import dataclass, field

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from .access import Cookies, same_origin
from .accounts import Accounts, Throttle


class First:
    """The key that lets one person make the first account of a host. Whoever started the host reads it at the
    terminal: without it anybody in the network could be quicker. It works once, and only while nobody has an account."""

    def __init__(self, key: str = "") -> None:
        self._key, self._lock = key, threading.Lock()

    def made(self, accounts: Accounts, key: str, name: str, password: str) -> str:
        with self._lock:
            if accounts.names():
                raise HTTPException(409, "There is an account already. Sign in with it.")
            if not self._key or not hmac.compare_digest(key.encode(), self._key.encode()):
                raise HTTPException(403, "This link is not the one of this start. Open the one in the terminal.")
            name = accounts.add(name, password)
            self._key = ""
            return name


class FirstAccount(BaseModel):
    key: str = Field(max_length=128)
    name: str = Field(max_length=64)
    password: str = Field(max_length=256)


class SignIn(BaseModel):
    name: str = Field(max_length=64)
    password: str = Field(max_length=256)


def _headers(request: Request) -> dict:
    return {name.lower(): value for name, value in request.headers.items()}


@dataclass(frozen=True)
class Auth:
    accounts: Accounts
    cookies: Cookies
    throttle: Throttle
    first: First = field(default_factory=First)

    def waiting(self) -> dict:
        """Whether nobody has an account yet, so the page offers to make one instead of asking for it."""
        return {"open": not self.accounts.names()}

    def begin(self, body: FirstAccount, request: Request, response: Response) -> dict:
        if not same_origin(_headers(request)):
            raise HTTPException(403, "Sign in on the page of this host.")
        name = self.first.made(self.accounts, body.key, body.name, body.password)
        response.set_cookie(value=self.accounts.open(name), **self.cookies.of(_headers(request)).settings)
        return {"name": name}

    def login(self, body: SignIn, request: Request, response: Response) -> dict:
        who = f"{body.name.strip().lower()}|{request.client.host if request.client else ''}"
        if not same_origin(_headers(request)):
            raise HTTPException(403, "Sign in on the page of this host.")
        if self.throttle.blocked(who):
            raise HTTPException(429, "Too many wrong tries. Wait five minutes.")
        name = self.accounts.verified(body.name, body.password)
        if name is None:
            self.throttle.failed(who)
            raise HTTPException(401, "Name or password is wrong.")
        self.throttle.passed(who)
        response.set_cookie(value=self.accounts.open(name), **self.cookies.of(_headers(request)).settings)
        return {"name": name}

    def logout(self, request: Request, response: Response) -> dict:
        cookie = self.cookies.of(_headers(request))
        if same_origin(_headers(request)):
            self.accounts.close(cookie.key(_headers(request)))
        response.delete_cookie(cookie.name, path="/", secure=cookie.secure, httponly=True, samesite="strict")
        return {"name": ""}

    def me(self, request: Request) -> dict:
        name = self.accounts.who(self.cookies.of(_headers(request)).key(_headers(request)))
        if name is None:
            raise HTTPException(401, "Sign in first.")
        return {"name": name, "admin": self.accounts.is_admin(name)}

    def router(self) -> APIRouter:
        router = APIRouter(prefix="/auth")
        router.add_api_route("/login", self.login, methods=["POST"])
        router.add_api_route("/first", self.waiting, methods=["GET"])
        router.add_api_route("/first", self.begin, methods=["POST"])
        router.add_api_route("/logout", self.logout, methods=["POST"])
        router.add_api_route("/me", self.me, methods=["GET"])
        return router
