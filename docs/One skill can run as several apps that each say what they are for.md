# One skill can run as several apps that each say what they are for

> Because a skill holds no state, it may work in more than one folder of a root, and whoever has two apps of one skill gives each a one-sentence purpose by which the workspace's agent chooses.

Part of: [[The root]]

Example: one shop app for companies and one for private customers, both from the same skill.

```bash
aios.py clone shop --title "Shop Wholesale" --purpose "Wholesale customers." --original-purpose "Private customers."
aios.py describe shop --purpose "Private customers, no wholesale."
```

In the dashboard, a tile's menu (right mouse button, the menu key, or a long touch) offers "Clone",
"Name and purpose" and "Remove"; `clone` and `describe` do the same from a terminal.

The rules:

- **Two of a kind say what each is for.** `clone` asks for the purpose of the new app (`--purpose`) and of
  the one it is cloned from (`--original-purpose`, needed unless it says so already). The sentence stands
  first in the table of apps in `_agent/AGENTS.md` and in `context`. One app of a skill needs none.
- **Name and folder come from the title.** "Shop Wholesale" becomes the app `shop-wholesale`, working in
  `<root>/shop-wholesale`. No two apps share a name, a title or a folder.
- **The skill sets up the empty folder.** A skill that needs more than an empty folder to begin says so in
  its `app.json` under `setup`, with what to ask first:
  `"setup": {"run": ["init", "--industry={industry}"], "ask": {"industry": {"title": {"en": "Template", "de": "Vorlage"}, "choices": ["neutral", "insurance"]}}}`.
  aios runs it for a clone with the answers given (`--setup '{"industry": "neutral"}'`, or the choices in the
  dashboard). Without `setup` the folder stays empty.
- `describe <name> [--title …] [--purpose …]` changes what an app is called and what it is for; `--title ""`
  gives it the title of the skill again.

## See also

- [[aios holds no state of its own]] — skills hold none either, which makes this possible
- [[A running host follows the apps the root names]] — a clone is there without a restart
- [[ask hands a task to the agent of one app]] — where the purpose decides which app gets a task
- [[aios writes the marked blocks of AGENTS.md, the user writes the business]] — the table the purpose stands in

Source: README.md, "Several apps of one skill"; `aios.py clone --help`, `aios.py describe --help`
