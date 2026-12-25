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
EFEX_BROWSER=chrome uv run --with-requirements requirements.txt --with playwright python -m unittest discover -s tests/browser   # the main ways, in your own Chrome
uvx ruff check                                                                       # Linter: mistakes, not style
```

All must pass. The command line (`scripts/efex.py`, `lib/`) uses only the Python standard library; the host
and the vault need what `requirements.txt` lists: it pins every
version and is made from `requirements.in`, by the command at its top. The dashboard is ES modules with Lit and has no build step.

- One change per pull request, with a test for what it fixes or adds.
- The documentation is a Zettelkasten in [docs/](docs/): one idea per note. Change the note a change touches,
  or add one, and link it.
- A change people notice gets a line in [CHANGELOG.md](CHANGELOG.md) under `## Unreleased`; one that breaks a
  skill, a command or a workspace stands there first, under **Breaking**.
- Commit messages say in a sentence what is true after the change, not what was done.

## Releasing

What the numbers mean stands in
[A release is a tag on main whose number says what breaks](docs/A%20release%20is%20a%20tag%20on%20main%20whose%20number%20says%20what%20breaks.md).

1. Set the number in `lib/version.py`, in the install commands of `README.md`, `site/index.html` and
   `site/docs/index.html`, and make `## Unreleased` in `CHANGELOG.md` the number. A test finds the one you forgot.
2. Commit on `main`, then tag it and push both at once, because the website names the tag as soon as it is out:

```bash
git tag -a v0.1.0 -m "efex 0.1.0" && git push --atomic origin main v0.1.0
```

The workflow [release.yml](.github/workflows/release.yml) runs the tests and publishes the release with its entry
of the changelog. A tag that is out is never moved: a mistake gets the next number.

By sending a contribution you agree that it is published under the [AGPL-3.0](LICENSE) like the rest of efex.
