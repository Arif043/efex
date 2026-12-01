"""Signing in and out of a host. Lies at /auth/, above every app."""
from dataclasses import dataclass

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from .access import SessionCookie, same_origin
from .accounts import Accounts, Throttle


class SignIn(BaseModel):
    name: str = Field(max_length=64)
    password: str = Field(max_length=256)


def _headers(request: Request) -> dict:
    return {name.lower(): value for name, value in request.headers.items()}


@dataclass(frozen=True)
class Auth:
    accounts: Accounts
    cookie: SessionCookie
    throttle: Throttle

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
        response.set_cookie(value=self.accounts.open(name), **self.cookie.settings)
        return {"name": name}

    def logout(self, request: Request, response: Response) -> dict:
        if same_origin(_headers(request)):
            self.accounts.close(self.cookie.key(_headers(request)))
        response.delete_cookie(self.cookie.name, path="/", secure=self.cookie.secure, httponly=True, samesite="strict")
        return {"name": ""}

    def me(self, request: Request) -> dict:
        name = self.accounts.who(self.cookie.key(_headers(request)))
        if name is None:
            raise HTTPException(401, "Sign in first.")
        return {"name": name, "admin": self.accounts.is_admin(name)}

    def router(self) -> APIRouter:
        router = APIRouter(prefix="/auth")
        router.add_api_route("/login", self.login, methods=["POST"])
        router.add_api_route("/logout", self.logout, methods=["POST"])
        router.add_api_route("/me", self.me, methods=["GET"])
        return router
