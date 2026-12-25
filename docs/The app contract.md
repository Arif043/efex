# The app contract

> A skill becomes an app through one file, `app.json`, which tells a host its command line, its addresses, its lifecycle, its webhooks, its frontend and its files.

Part of: [[efex]]

## The file

- [[app.json is the contract between a skill and a host]] — every field in short, with links to the details

## Writing one

- [[A new skill begins from one that runs]] — `new-skill` and `skill-check`

## Addresses and commands

- [[Routes map addresses under api to commands]] — `run` and `file` routes, placeholders, `commands` for pages
- [[Free text goes inside an option, never as a bare argument]] — why a placeholder alone must be a plain word

## Coming in and leaving

- [[The lifecycle tells an app when it comes into a host and when it leaves]] — `onMounted` with `{url}`, `{hooks}`, `{log}`, and `onUnmounted`
- [[A composer hands every app further values when it comes in]] — `told`, and efex's `{notes}`

## Calls from outside

- [[Webhooks are served without a sign-in and checked by the app]] — open addresses, limits set by the host

## The page

- [[The frontend of an app is a module that is mounted]] — `mount(target, host)` and what `host` holds
- [[An app keeps to its element]] — nothing outside `target`

## Files

- [[Files are listed, opened and added only through the app]] — `files.list`, `files.open` and the optional `files.add`

## Backups

- [[Every app writes its own backup into a folder it is given]] — `backup.save` and `backup.restore`, and where efex keeps the copies

## The home screen

- [[A widget shows an app on the home screen after a template]] — `widgets`: a command, a template and its sizes

## Who reads it

- [[The host]] — how the host serves what the contract names
