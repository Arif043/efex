# Where a host stands decides what must be in front of it

> On your own computer nothing is needed in front of the host; reached from elsewhere, a reverse proxy, a VPN or a tunnel must do the encryption.

Part of: [[Signing in and security]]

Where the host is reached from decides what has to stand in front of it.

| Where | Start | What is in front |
|---|---|---|
| This computer, for yourself | nothing more | nothing: it listens on 127.0.0.1 |
| A server (VPS) | `--public-name os.example.com` | a reverse proxy on the same computer that does TLS and passes on to the port (`host/deploy/Caddyfile`; as a service `host/deploy/host.service`) |
| Your own computer, for people in your VPN | `--bind <address of this computer in the VPN>` | nothing: the VPN encrypts. Never on an open network, where the password would cross readable |
| Your own computer, from the internet | `--public-name <name>` | a tunnel that does TLS and ends on this computer (Tailscale Funnel, Cloudflare Tunnel) |

`--public-name` and `--bind` are given to `web` and to `service install` alike.

**What holds in every case.**

- The host listens on one address you name, never on all; without one, on 127.0.0.1.
- Every answer carries a content security policy: scripts only from the host itself.
- One process, one worker, because the conversations with the agents live in it. `GET /health` answers
  `{"ok": true}`.
- `Ctrl+C` or a plain kill closes the agents and tells the apps the host is gone.

Before setting up a host for several people or on a server, read this section of `host/README.md` and tell the
user that everyone who signs in shares the same data and agents.

## See also

- [[Everyone who signs in shares the same data and agents]] — what to say before others sign in
- [[A session lives in a cookie no script can read]] — what changes with a public name
- [[The service keeps the host running]] — where `--bind` and `--public-name` are given for good
- [[The dashboard can be installed as an app on a phone]] — why a phone needs HTTPS or a VPN

Source: host/README.md, "Signing in, and where a host may stand"; README.md, "The service" ("Several people, or a server")
