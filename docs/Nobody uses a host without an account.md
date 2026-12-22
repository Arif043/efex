# Nobody uses a host without an account

> Whoever uses a host signs in with an account, also on your own computer; there is no way in without one.

Part of: [[Signing in and security]]

A host is served by uvicorn with FastAPI, and whoever uses it signs in with an account. This holds on
127.0.0.1 too. A host started while nobody has an account prints a link that makes the
first one.

**The first account** is made on the page the link of the terminal opens. The key in it is new at every start, works
once and only while nobody has an account; a host kept as a service prints it into `efex.log`. Without the link the
page only says where to find it.

**Making an account** at the terminal, one per person:

```bash
efex.py --root ~/workspace users add anna      # asks for the password
```

The password is typed at the terminal: never given as an argument and never asked for in a chat. It has at least
12 characters. `users add` for a name that exists sets a new password and signs that account out everywhere.
`users list` and `users remove <name>` complete the command.

**What is stored.** Accounts lie in one SQLite file, `accounts.sqlite` in the root (`host/accounts.py`): of a
password a scrypt hash with its own salt, of a session a hash of its key. Nothing in it is readable.

**Guessing is slowed.** Five wrong passwords for one name from one place block that pair for five minutes. A wrong
name and a wrong password get the same answer after the same time.

**Changing your own password.** `POST /auth/password` with `{current, password}`; every other session of yours
ends. `GET /auth/me` says who you are: `{name, admin}`.

## See also

- [[The first account is an administrator and the last one stays]] — who may keep the other accounts
- [[A session lives in a cookie no script can read]] — what signing in leaves behind
- [[A new workspace is set up in the browser]] — what follows the first account
- [[Setting up a workspace takes five steps]] — where making an account comes in

Source: host/README.md, "Signing in, and where a host may stand"; README.md, root table (`accounts.sqlite`), "Setting a workspace up" step 4, "Commands" (row "Who may sign in")
