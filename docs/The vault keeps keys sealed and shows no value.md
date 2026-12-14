# The vault keeps keys sealed and shows no value

> Keys of providers and tokens lie sealed in the vault of the workspace under a name; a value is written and used, never shown, and its key lies outside the workspace.

Part of: [[The dashboard]]

The vault is for what must not be read by whoever gets hold of the workspace's folder: keys of providers,
tokens, passwords.

```bash
aios.py vault                  # the names of what is kept sealed
aios.py vault-set google-ai    # asks for a value and seals it under the name
aios.py vault-remove google-ai # removes an entry nothing uses
```

- **No command shows a value.** `vault-set` asks for it; it is never given as an argument. In the dashboard
  the tile Vault lists the names; a value typed there is never shown again, only replaced or removed.
- **Whatever uses an entry takes it itself.** The agent's voice in a call names its entry with
  `voice --provider gemini --key <entry>`; pushes of calls keep the private half of their key there too. The
  agent never needs a value, never asks for a key in the chat and never writes one into a note. If a key is
  missing it tells the user its name and to put it in under Vault, or with `vault-set <name>`.
- **An app names its secrets in its contract.** `app.json` says under `secrets` what it needs and in which
  variable, e.g. the blog `{"key": {"env": "VIZYON_BLOG_KEY", …}}`. It is kept as the entry `<app>.<secret>`
  (`blog.key`: the app's name keeps two apps of one skill apart). The host gives the value to every command of
  the app, its worker and its agent, read anew at every call, so a value put in while the host runs is used at
  once; while the entry is missing the variable is empty and the app says what is missing. The page Vault shows
  on top what an app needs and the vault lacks, `vault` prints it as `missing:`. An entry an app names counts
  as used and is not removed. The value stands in the environment of the app's agent too: it never needs to
  read it, and its skill tells it not to.
- **Sealed in the root, keyed elsewhere.** The entries lie sealed in `aios.sqlite` (AES-256-GCM, bound to
  their name: an entry put under another name does not open). The key lies with the user of the computer: in
  the keychain on macOS, otherwise in `~/.config/aios/keys` (`AIOS_KEYS` names another folder). So a copy, a
  backup or a synced folder holds nothing that opens them. It protects what is stored, not against a program
  that runs as the user.
- A name is lower case letters, digits, `.`, `-` and `_`, e.g. `google-ai`. The names are no secret.
- The vault needs the Python package `cryptography` (`requirements.txt`).

## See also

- [[The service keeps the host running]] — started with what the vault needs
- [[A call rings on a closed phone through Web Push]] — its signing key lies in the vault
- [[A session lives in a cookie no script can read]] — the other side of keeping secrets out of reach

Source: references/dashboard.md, "The vault"; README.md, "Commands" (the vault, the agent's voice), "Calls on a closed phone"; host/README.md, "secrets"; lib/vault.py, lib/key_rings.py, lib/vault_commands.py; host/cli.py; web/static/js/vault.js
