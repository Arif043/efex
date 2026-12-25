# Security

efex lets AI agents work with the data of a business and keeps keys and passwords in its vault, so a flaw in
it can hurt the people who run it. Please report one privately, not in a public issue.

## Reporting a vulnerability

Use **[Report a vulnerability](https://github.com/Arif043/efex/security/advisories/new)** on the Security tab of
this repository. Say what you found, how to reproduce it and what an attacker could do with it. You will get an
answer within a week; once a fix is out, you are named in the advisory if you like.

## What counts

- A way to sign in without an account, to act as another account, or to reach a workspace's data, its vault or
  its agents from outside.
- A way for a skill, a file of the context or a page of an app to run commands it is not allowed by its
  `app.json`, or to read another app's data.
- A way for a text an agent reads to make it do what needs the yes of a person (see
  [An agent is kept from what a stranger's text could talk it into](docs/An%20agent%20is%20kept%20from%20what%20a%20stranger%27s%20text%20could%20talk%20it%20into.md)).
- A value of the vault shown, logged or sent anywhere.

What is not a flaw of efex: a host opened to the internet without a reverse proxy or VPN in front (see
[Where a host stands decides what must be in front of it](docs/Where%20a%20host%20stands%20decides%20what%20must%20be%20in%20front%20of%20it.md)),
an agent doing what a person with an account told it to, a skill someone took in on purpose, whose code runs with your rights, what Codex does inside the
workspace's own folder, where its sandbox lets it write, and what Pi does: it knows no limits, so it
only works where you choose it.

## Supported versions

Only the newest [release](https://github.com/Arif043/efex/releases) is supported: a fix comes as a new release, and there
are no release branches. `efex --version` says which one you run.
