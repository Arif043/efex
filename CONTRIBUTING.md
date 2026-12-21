# Contributing

Thank you for looking at efex. It is built by one person, so the way in is kept simple.

- **Bugs and ideas:** open an issue. Say what you did, what you expected and what happened.
- **Pull requests:** welcome for bugs, tests and documentation. For a new feature, open an issue first so we can
  agree on it before you spend time on code.
- **Security issues:** never in an issue, see [SECURITY.md](SECURITY.md).

## Working on efex

```bash
uv run --with-requirements requirements.txt python -m unittest discover -s tests   # Python tests
node --test tests/js/*.mjs                                                           # JavaScript tests
```

Both must pass. The command line (`scripts/efex.py`, `lib/`) uses only the Python standard library; the host
and the vault need what `requirements.txt` lists. The dashboard is ES modules with Lit and has no build step.

- One change per pull request, with a test for what it fixes or adds.
- The documentation is a Zettelkasten in [docs/](docs/): one idea per note. Change the note a change touches,
  or add one, and link it.
- Commit messages say in a sentence what is true after the change, not what was done.

By sending a contribution you agree that it is published under the [AGPL-3.0](LICENSE) like the rest of efex.
