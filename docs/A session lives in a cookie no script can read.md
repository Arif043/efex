# A session lives in a cookie no script can read

> After signing in, a session of 30 days is kept in an `HttpOnly`, `SameSite=Strict` cookie, and a call that changes something must come from a page of the host.

Part of: [[Signing in and security]]

**The cookie.** A session lasts 30 days. Its cookie is `HttpOnly`, so no script of a page can read it, and
`SameSite=Strict`. Under a public name it is also `Secure` and tied to the host by its `__Host-` name; under an address in the LAN it is the plain one, so signing in works there over http. The host keeps
only a hash of the session's key, not the key itself.

**What a call must carry.** A call counts only under a name of the host. One that changes something counts only if
a page of the host sent it, as its `Origin` says.

**Sessions end** when you change your own password (every other session of yours), when an administrator sets a
new password for an account or removes it, and when `users add` gives an existing name a new password.

**Keys that are not sessions.** The agents of the host reach it with a key of this start, `HOST_URL` and
`HOST_TOKEN` in their environment, which no person ever sees. An app's wake call carries a key of its own, so
nobody outside can make the host fetch events.

## See also

- [[Nobody uses a host without an account]] — how a session is begun
- [[Where a host stands decides what must be in front of it]] — when the cookie is `Secure`
- [[An app wakes the host with a call that carries nothing]] — the wake call and its key
- [[Webhooks are served without a sign-in and checked by the app]] — the one kind of call without a session

Source: host/README.md, "Signing in, and where a host may stand"
