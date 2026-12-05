# Files are listed and opened only through the app

> An app that keeps files names two commands, `files.list` and `files.open`, and the host shows those files through them alone, never reading the app's folders itself.

Part of: [[The app contract]]

An app that keeps files may say so in its contract, for a page that shows the files of several apps in one place:

```json
"files": { "list": ["files", "--folder={folder=}"], "open": ["file", "--name={name}"] }
```

- `list` prints `{"folders": [{"name", "title"}], "files": [{"name", "title", "size", "modified"}]}` for one folder, the top one without `folder`. A name is whatever the app understands; the title is what people read.
- `open` prints `{"path": …}`; the host hands that file back as for a preview (`POST api/files/open` with `{name}`).

## What counts as a file

A file here is a document someone put into the app: an offer, a picture, a PDF. A text an app works with lies in its database and is no file.

## Why only through the app

Files are shown and never changed, and the host never reads an app's folders itself. That keeps to the rule that [[Every app works only in its own folder|every app works only in its own folder]] and that the host reaches a skill only through its command line.

## See also

- [[The host reaches a skill only through its command line]] — the same rule for every other call
- [[Routes map addresses under api to commands]] — a `file` route hands a file back the same way

Source: host/README.md, "Files: what an app keeps, shown in one place"
