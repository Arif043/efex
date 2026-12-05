# Free text goes inside an option, never as a bare argument

> An argument that is only a placeholder must be a plain word; free text belongs in an option like `--text={text}`, where it can never become an option of its own.

Part of: [[The app contract]]

The host fills values from an address, a query, a JSON body or a page into the commands of a skill. A value that stood alone as an argument could start with `--` and be read by the command line as an option, or name a path that leaves a folder. So the contract keeps free text inside an option:

```json
{ "post": "document", "file": ["view", "document", "{id}", "--name={name}"] }
```

Here `{id}` is a plain word, and `{name}`, which may hold anything, stands after `--name=`.

## How the host checks what a page sends

For `POST api/run` the host builds the call itself and checks every part (`cli.py`):

- A bare (positional) argument must match `^[A-Za-z0-9][A-Za-z0-9._-]*$`: it starts with a letter or digit, so it can never be read as an option or leave a folder.
- An option name must match `^[a-z][a-z0-9-]*$`.
- An option's value becomes `--name=value`; `true` becomes `--name`, and `false` or no value leaves the option out. A value that is not text or a number is refused.
- Options must be an object and `stdin` text.

A value that breaks these rules is refused with an error, before any process starts.

## See also

- [[Routes map addresses under api to commands]] — where the placeholders stand
- [[The host reaches a skill only through its command line]] — why every value ends up on a command line

Source: host/README.md, "Routes"; host/cli.py
