---
name: {{name}}
description: {{description}} Use this skill whenever the task is about {{title}} - "add this to {{title}}", "what is open in {{title}}", "tick off entry 3". Also inside a folder that holds {{name}}.sqlite.
---

# {{title}}

The skill keeps nothing itself: everything lies in a **store**, a folder named with `--root`, otherwise
`${{ENV}}_DIR`, otherwise the current folder.

```
python3 <skill>/scripts/{{name}}.py [--root <store>] <command>
```

Run one command per call. `--help` shows what each one takes.

## Rules

1. **Look before you write.** Read `view entries` first, so nothing is added twice.
2. **Remove only what the user asks to have removed.** Something finished is `done`, not removed.
3. **Say what you did**, with the number of the entry, so the user can find it.

## Commands

| What | Command |
|---|---|
| Everything, as JSON | `view entries` |
| Add an entry | `add --title="…"` |
| Another title | `rename <number> --title="…"` |
| Tick off, and open again | `done <number>`, `reopen <number>` |
| Find by words | `search --text="…"` |
| Remove for good | `remove <number>` |
| What still needs a hand | `check` |
