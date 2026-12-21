# The host reaches a skill only through its command line

> The host never imports code of a skill: it reads `app.json` and starts the skill's command line as a process of its own for every request.

Part of: [[The host]]

The host shows a skill in a browser. It is part of efex, written in Python 3.9+ with FastAPI and uvicorn, and depends on nothing of any skill. One host serves one skill on its own or many side by side, each below its own address:

```python
from pathlib import Path
from host import Listen, serve

listen = Listen(8377, Path.home() / "shop" / "accounts.sqlite")              # the port, and who may sign in
serve({"": (Path("skills/shop"), Path.home() / "shop")}, listen, "Shop")      # one skill, at /
serve({"apps/shop": (shop, store), "apps/notes": (notes, folder)}, listen, "OS")  # several
serve(lambda: apps_of(folder), listen, "OS")  # apps that may change while the host runs
```

Each app is a pair: the skill folder (where `app.json` lies) and the working directory it works in.

## How a call is made

- The command line starts as `cli` in [[app.json is the contract between a skill and a host|app.json]] says, relative to the skill folder; `"python"` there means the host's own interpreter.
- If the contract names `workdir.option` (e.g. `--root`), the host adds that option with the working directory to every call.
- Every request runs one process; a call that takes longer than 60 seconds is cut off (`TIMEOUT_SECONDS` in `cli.py`).
- A page may run only commands the contract lists under `commands`, and every value it sends is checked first (see [[Free text goes inside an option, never as a bare argument]]). The account that asked is handed to the command as `HOST_USER`, so an app can keep who did what.

## Why

Because nothing is imported and no state is shared, two skills cannot disturb each other, and a skill may be written in any language. This is the same separation that lets [[efex is a composition root, not a platform|efex compose skills]] without knowing their insides.

## See also

- [[app.json is the contract between a skill and a host]] — what the host reads instead of code
- [[Routes map addresses under api to commands]] — how an address becomes a call
- [[A running host follows the apps the root names]] — the variant of `serve` with a function

Source: host/README.md, introduction and "The contract"; host/cli.py
