"""Keeping the accounts of a host from a page: an administrator adds and removes accounts, gives a new
password and says who else is an administrator; everyone changes their own password. Lies at /auth/."""
from dataclasses import dataclass

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from .access import Cookies, same_origin
from .accounts import Accounts, Throttle, account_name
from .asgi_auth import _headers


class NewUser(BaseModel):
    name: str = Field(max_length=64)
    password: str = Field(max_length=256)
    admin: bool = False


class NewPassword(BaseModel):
    password: str = Field(max_length=256)
    current: str = Field(default="", max_length=256)


class Role(BaseModel):
    admin: bool


@dataclass(frozen=True)
class Users:
    accounts: Accounts
    cookies: Cookies
    throttle: Throttle

    def _who(self, request: Request, changes: bool = True) -> str:
        """Who is signed in. A change counts only if a page of this host sent it."""
        name = self.accounts.who(self.cookies.of(_headers(request)).key(_headers(request)))
        if name is None:
            raise HTTPException(401, "Sign in first.")
        if changes and not same_origin(_headers(request)):
            raise HTTPException(403, "Change accounts on the page of this host.")
        return name

    def _admin(self, request: Request, changes: bool = True) -> str:
        name = self._who(request, changes)
        if not self.accounts.is_admin(name):
            raise HTTPException(403, "Only an administrator keeps the accounts.")
        return name

    def _other(self, name: str) -> str:
        name = account_name(name)
        if name not in self.accounts.names():
            raise HTTPException(404, f"There is no account {name}.")
        return name

    def listed(self, request: Request) -> dict:
        self._admin(request, changes=False)
        return {"users": [{"name": a.name, "admin": a.admin, "created": a.created} for a in self.accounts.listed()]}

    def add(self, body: NewUser, request: Request) -> dict:
        self._admin(request)
        if account_name(body.name) in self.accounts.names():
            raise HTTPException(409, "An account of this name exists already.")
        return {"name": self.accounts.add(body.name, body.password, body.admin)}

    def remove(self, name: str, request: Request) -> dict:
        if self._admin(request) == self._other(name):
            raise HTTPException(400, "You cannot remove the account you are signed in with.")
        self.accounts.remove(name)
        return {"name": name}

    def role(self, name: str, body: Role, request: Request) -> dict:
        self._admin(request)
        self.accounts.set_admin(self._other(name), body.admin)
        return {"name": name, "admin": body.admin}

    def password(self, name: str, body: NewPassword, request: Request) -> dict:
        """An administrator gives an account a new password. Whoever was signed in with it is signed out."""
        self._admin(request)
        self.accounts.set_password(self._other(name), body.password)
        return {"name": name}

    def own_password(self, body: NewPassword, request: Request) -> dict:
        """Needs the current password again. The session the change came from stays, every other one ends."""
        name = self._who(request)
        if self.throttle.blocked(f"{name}|password"):
            raise HTTPException(429, "Too many wrong tries. Wait five minutes.")
        if self.accounts.verified(name, body.current) is None:
            self.throttle.failed(f"{name}|password")
            raise HTTPException(403, "The current password is wrong.")  # not 401: the session itself holds
        self.accounts.set_password(name, body.password, keep=self.cookies.of(_headers(request)).key(_headers(request)))
        return {"name": name}

    def router(self) -> APIRouter:
        router = APIRouter(prefix="/auth")
        router.add_api_route("/users", self.listed, methods=["GET"])
        router.add_api_route("/users", self.add, methods=["POST"])
        for path, change in (("remove", self.remove), ("role", self.role), ("password", self.password)):
            router.add_api_route(f"/users/{{name}}/{path}", change, methods=["POST"])
        router.add_api_route("/password", self.own_password, methods=["POST"])
        return router
