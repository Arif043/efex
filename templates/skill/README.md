# {{title}}

{{description}}

A skill for [efex](https://github.com/Arif043/efex): agents work with it by `SKILL.md`, people by its page, and both by
the same command line.

| Path | What it is |
|---|---|
| `app.json` | the contract: what a workspace needs to show the app |
| `SKILL.md` | what an agent reads before it works |
| `scripts/{{name}}.py` | the command line, the only way to the data |
| `lib/entries.py` | what an entry is and how it is kept |
| `web/static/` | the page: one element, written with Lit, without a build |
| `tests/` | the tests |

```bash
python3 -m unittest discover -s tests       # the tests
efex skill-check .                          # whether a workspace can take it in, tried out in an empty folder
efex --root ~/workspace add .               # into a workspace; after a change: update .
```
