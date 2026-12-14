# A running host follows the apps the root names

> An app that is added, cloned or removed is there, or gone, in a running dashboard without a new start.

Part of: [[The root]]

The dashboard does not read the list of apps once. aios hands the host a function instead of a fixed list,
and the host asks it again:

- after every command a page runs,
- on `POST <app>/api/changed`,
- and every few seconds.

So a change made in the dashboard shows at once, and one made with a command from a terminal (`add`,
`clone`, `remove`) within a few seconds.

What the host does with the answer:

- An app that is named now is mounted.
- An app that is named no more, or works in another folder now, is taken out: its agents and its worker are
  ended.
- An app whose `app.json` is another file now, because `update` replaced its skill, is taken out and mounted
  anew with the new contract.
- An app that cannot be mounted while the host runs is left out and tried again. At the start of the host the
  same is an error.

```python
serve(lambda: apps_of(folder), listen, "OS")  # apps that may change while the host runs
```

## See also

- [[A root is a folder that lists skills as apps]] — the list the host follows
- [[One skill can run as several apps that each say what they are for]] — a clone appears this way
- [[The lifecycle tells an app when it comes into a host and when it leaves]] — what an app is told on the way in and out
- [[The service keeps the host running]] — the host that follows

Source: README.md, "Several apps of one skill" ("A running host follows"); host/README.md, opening
