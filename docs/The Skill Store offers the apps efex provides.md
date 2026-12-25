# The Skill Store offers the apps efex provides

> The Skill Store is a page of the workspace that lists the apps of a catalog; an administrator takes one in with a press, and it comes in exactly as any other app does.

Part of: [[The dashboard]]

The tile "Skill Store" (`/_store`) shows what the catalog offers, as the store of a phone does. It opens on
"Discover": one app large on its own colour, the first that can be taken and is not here yet, and under it every
app there is, side by side, whatever it is for. "Categories" lists the same apps by what they are for. Words in
the search field narrow both. An app that is here says "Open", one that can be taken "Get", and one the catalog
only announces "Soon".

- **A catalog is a JSON file**, `{"apps": [...]}`. An entry names the app (the name in its `app.json`), its
  title and description (a text, or one per language), a category, an icon and a colour, and its `source`: what
  `add` takes, the address of a Git repository or a folder or ZIP beside the catalog. Without a source the entry
  is announced only.
- **Today the catalog comes with efex**, as `store/catalog.json`; `$EFEX_STORE` names another file. It is meant
  to be read from efex's repository on GitHub. Only `catalog_file()` in `lib/store.py` knows where it comes from.
- **The store only knows where an app lies.** `store-add <name>` looks the source up and hands it to `add`, so
  everything of [[A root keeps the skills of its apps in _skills]] holds: a copy, checked, one process at a time.
  A page never names an address, only a name of the catalog.
- **Looked at before it comes in.** "Get" runs `store-add <name> --look` and shows what the app brings beside
  its pages; only "Add" takes it in. Both routes are an administrator's, since an app runs on this computer with
  the rights of the workspace. Everybody sees the catalog.
- **Here is what runs it.** An entry is here when an app of the root uses the skill `_skills/<name>`; `remove`
  on its tile takes it out again, and the store offers it anew.
- **efex itself still names no skill.** The names stand in the catalog, which is data; no rule, command or page
  of efex knows one of them ([[efex is a composition root, not a platform]]).

```
efex.py store              # what is offered, and what of it is here
efex.py store-add shop     # take one in
```

A skill that cannot be fetched says why in words: it is not public, or the server could not be reached.

## See also

- [[Routes map addresses under api to commands]] — `store`, `store/look`, `store/add`
- [[The dashboard has two views and a dock]] — the tiles of the workspace's own

Source: lib/store.py, lib/store_commands.py; store/catalog.json; web/static/js/store.js; app.json
