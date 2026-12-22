# A release is a tag on main whose number says what breaks

> efex is released as `v<major>.<minor>.<patch>`, a tag on `main`; people install a tag, never whatever lies on `main`, and the number tells them whether an update asks something of them.

Part of: [[efex]]

Skills and workspaces are built on three things of efex, and a change that breaks one of them is a breaking
change:

- the contract, `app.json`, and what the host hands an app;
- the commands of `efex.py` and the JSON they print;
- the layout of a root.

| Number | When |
|---|---|
| `0.1.1` | only fixes; safe to take |
| `0.2.0` | something new. Before 1.0.0 it may also break one of the three, which then stands first in `CHANGELOG.md` under **Breaking** |
| `1.0.0` | the three are to stay as they are; from then on only a new first number breaks them |

- **One number, in `lib/version.py`.** `efex.py --version` prints it, and for a clone that has moved on since the
  release also the commit. A test holds README, website and changelog to the same number.
- **No release branches.** Only the newest release gets fixes, as a new release.
- **A root goes forward, not back.** The first command of a newer efex brings an older root up to date. Nothing
  leads back, so a copy of the root is made before an update.

## See also

- [[efex holds no state of its own]] — why a new version reaches every root
- [[app.json is the contract between a skill and a host]] — what a skill relies on

Source: lib/version.py; CHANGELOG.md; CONTRIBUTING.md, "Releasing"; .github/workflows/release.yml
