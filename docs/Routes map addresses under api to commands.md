# Routes map addresses under api to commands

> Each entry of `routes` in `app.json` binds an address under the app's `api/` to a command of its command line, whose output becomes the answer.

Part of: [[The app contract]]

```json
{ "get": "customers/{id}", "run": ["view", "customer", "{id}", "--journal={journal=50}"] }
{ "post": "document", "file": ["view", "document", "{id}", "--name={name}"] }
```

- A route names its method, `get` or `post`, with the address pattern.
- `run`: the command prints JSON, which is the answer.
- `file`: the command prints `{"path": …}`; the host hands that file back for a preview.
- `{id}` takes its value from the address, the query or the JSON body. `{journal=50}` has a default, used when no value is given.
- An argument that is only a placeholder must be a plain word; free text goes inside an option ([[Free text goes inside an option, never as a bare argument]]).
- A route with `"admin": true` is answered to administrators only, for what may hold other people's data.
- A `post` route with `"upload": true` takes a file as its body, its name in the header `x-name`: the host holds it while the command runs and names it `{path}` and `{name}`, never a `{path}` of the request. aios takes a ZIP of a skill this way ([[A root keeps the skills of its apps in _skills]]).

## Commands a page may run

Besides fixed routes, a page may run a command through `POST api/run` with `{command, positional, options, stdin}`. Only commands listed under `commands` in the contract are allowed; any other is refused with "Command not available in the frontend". The answer says `ok`, the `output` and the `error` of the command.

Every call under `api/` needs a session ([[Nobody uses a host without an account]]).

## See also

- [[app.json is the contract between a skill and a host]] — the other fields of the contract
- [[The host adds the chat and run addresses to every app]] — the addresses every app gets without naming them

Source: host/README.md, "Routes", "What the host adds to every app", "What the host notes"; host/contract.py, host/cli.py
