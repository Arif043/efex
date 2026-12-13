# aios holds no state of its own

> aios is a program: everything that belongs to a workspace lies in its root, so aios may lie anywhere and serve any number of roots.

Part of: [[The root]]

aios is a program, not a skill. It keeps nothing about a workspace in its own folder. The apps, the
automations, the inbox, the vault entries, the accounts and the context all lie in the root
(`aios.json`, `aios.sqlite`, `accounts.sqlite`, `context/`).

The same holds for the skills: a skill holds no state either, which is why one skill may work in more than
one folder of a root.

What this means in practice:

- **aios may lie anywhere.** A root names aios by its path, in `AGENTS.md` and in the service. After moving
  aios, run `link` and `service install` for every root.
- **A new version reaches every root.** At every start the host writes its blocks of `AGENTS.md` and the
  subagents again, so a root follows the version of aios that serves it. After a new version of aios:
  `service install` again.
- **`link` writes again what aios keeps in a root:** its blocks of `AGENTS.md`, the context and the
  links to it in every app's folder, where they are missing. A root of an older aios has its notes moved from
  `wissensbasis/` to `context/notes/`.
- **One service per root.** Each root gets its own service, named after the root's folder.

## See also

- [[A root is a folder that lists skills as apps]] — what the root holds instead
- [[One skill can run as several apps that each say what they are for]] — possible because skills hold no state either
- [[The service keeps the host running]] — the service of one root
- [[aios writes the marked blocks of AGENTS.md, the user writes the business]] — what `link` and a start write again

Source: README.md, opening, "The service", "The program" (last paragraph), "Several apps of one skill"; `aios.py link --help`
