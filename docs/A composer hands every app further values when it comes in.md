# A composer hands every app further values when it comes in

> Whoever composes apps into a host may add placeholders to `onMounted` with `serve(..., told=…)`, the same for every app, and an app writes them with a default so it also comes into a host that has none.

Part of: [[The app contract]]

The host itself fills `{url}`, `{hooks}` and `{log}` in `lifecycle.onMounted` ([[The lifecycle tells an app when it comes into a host and when it leaves]]). A composer can hand further values through `serve(..., told=…)`. efex hands `{notes}`.

## Write them with a default

An app cannot know whether the host it comes into hands such a value. So it writes the placeholder with an empty default:

```json
"onMounted": ["subscribe", "--notes={notes=}"]
```

Then it also comes into a plain host, where `{notes}` is empty. Like every value of `onMounted`, it is the app's to keep or to leave out.

## The example of efex

In efex `{notes}` is a JSON list of the parts of the command `efex.py --root <root> note-resolve`. The app runs that command with its own text on the input and gets back the notes its links to notes name:

```
{"notes": [{"title", "id", "content"}], "missing": [...], "left_out": [...]}
```

The app imports nothing of efex; outside a dashboard the links stay text ([[An app resolves the links to notes in its own texts]]).

## See also

- [[An app resolves the links to notes in its own texts]] — what efex's value is for
- [[efex is a composition root, not a platform]] — efex as the composer

Source: host/README.md, "The contract" (`lifecycle.onMounted`); README.md, "Notes in an app"; host/host.py (`told`)
