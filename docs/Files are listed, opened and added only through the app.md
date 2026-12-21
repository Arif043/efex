# Files are listed, opened and added only through the app

> An app that keeps files names two commands, `files.list` and `files.open`, and optionally a third, `files.add`; the host shows and adds those files through them alone, never reading or writing the app's folders itself.

Part of: [[The app contract]]

An app that keeps files may say so in its contract, for a page that shows the files of several apps in one place:

```json
"files": { "list": ["files", "--folder={folder=}"], "open": ["file", "--name={name}"],
           "add": ["file-add", "--from={path}", "--folder={folder=}", "--name={name=}"] }
```

- `list` prints `{"folders": [{"name", "title"}], "files": [{"name", "title", "size", "modified"}]}` for one folder, the top one without `folder`. A name is whatever the app understands; the title is what people read.
- `open` prints `{"path": …}`; the host hands that file back as for a preview (`POST api/files/open` with `{name}`).
- `add`, optional, takes a file a page uploads with `POST api/files/add`: the bytes are the body, the headers
  `x-name` and `x-folder` carry name and folder (URI-encoded). The host holds the upload in a temporary folder of
  its own only while the app's command runs, with `{path}` filled in, and deletes it after. An app without `add`
  takes no uploads.

## What counts as a file

A file here is a document someone put into the app: an offer, a picture, a PDF. A text an app works with lies in its database and is no file.

## Why only through the app

The host never reads or writes an app's folders itself: it lists, opens and adds a file only through the app's
commands, and what the app does with an added file is the app's own. That keeps to the rule that [[Every app works only in its own folder|every app works only in its own folder]] and that the host reaches a skill only through its command line.

## See also

- [[The host reaches a skill only through its command line]] — the same rule for every other call
- [[Routes map addresses under api to commands]] — a `file` route hands a file back the same way
- [[Files of the context are kept as they came, without versions]] — efex's own use of `files`, with `add`, for the context

Source: host/README.md, "Files: what an app keeps, shown in one place"; host/shelf.py; app.json (`files`)
