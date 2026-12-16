# Where a host stands decides what must be in front of it

> On your own computer and in your own network nothing is needed in front of the host; reached from elsewhere, a reverse proxy, a VPN or a tunnel must do the encryption.

Part of: [[Signing in and security]]

Where the host is reached from decides what has to stand in front of it.

| Where | Start | What is in front |
|---|---|---|
| This computer and your own network (LAN) | nothing more | nothing: it listens on every address of this computer, reached at http://<address of this computer>:8400. The password crosses the LAN readable: only in a network you trust |
| This computer alone | `--bind 127.0.0.1` | nothing |
| A server (VPS) | `--public-name os.example.com` | a reverse proxy on the same computer that does TLS and passes on to the port (`host/deploy/Caddyfile`; as a service `host/deploy/host.service`) |
| Your own computer, for people in your VPN | `--bind <address of this computer in the VPN>` | nothing: the VPN encrypts. Never on an open network, where the password would cross readable |
| Your own computer, from the internet | `--public-name <name>` | a tunnel that does TLS and ends on this computer (Tailscale Funnel, Cloudflare Tunnel) |

`--public-name` and `--bind` are given to `web` and to `service install` alike.

**What holds in every case.**

- Without `--bind` the host listens on every address of this computer (0.0.0.0 and ::) and is reached from
  the whole network under an address of this computer or its name: alone, as `<name>.local` or in a
  domain of its networks (`search` in resolv.conf, e.g. `<name>.<tailnet>.ts.net` of Tailscale); other names are refused.
  With `--bind` it listens on that one address.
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
