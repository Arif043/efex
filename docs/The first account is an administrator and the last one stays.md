# The first account is an administrator and the last one stays

> The first account made is an administrator, and the last administrator can neither be removed nor lose that role while other accounts exist.

Part of: [[Signing in and security]]

An account is an administrator or not.

- **The first one is.** `users add <name>` makes the first account an administrator; `users add <name> --admin`
  makes another one.
- **Administrators keep the accounts from a page too,** through `/auth/`:

| Address | What |
|---|---|
| `GET /auth/users` | the accounts: `{users: [{name, admin, created}]}` |
| `POST /auth/users` | `{name, password, admin}`: a new account |
| `POST /auth/users/<name>/password` | `{password}`: a new password; that account is signed out |
| `POST /auth/users/<name>/role` | `{admin}` |
| `POST /auth/users/<name>/remove` | removes it and signs it out; never the account you are signed in with |

- **The last one stays.** While other accounts exist, the last administrator can neither be removed nor lose the
  role.
- **The terminal always works.** The command line `users` works whoever is signed in, so whoever reaches the
  computer can always get back in.

In the dashboard, the record (`log`) is shown as the tile "Record" to administrators only.

## See also

- [[Nobody uses a host without an account]] — how accounts are made and stored
- [[The host notes what nobody else sees in the record]] — a tile only administrators see

Source: host/README.md, "Signing in, and where a host may stand" (list and address table); README.md, "Setting a workspace up" step 4, "Commands" (rows "Who may sign in", "The record")
