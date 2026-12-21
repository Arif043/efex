# efex writes the marked blocks of AGENTS.md, the user writes the business

> In the two `AGENTS.md` files of a root, three blocks between marks belong to efex and are rewritten again and again, while everything else, above all the section "The business", belongs to the user.

Part of: [[The root]]

efex writes three marked blocks:

| Block | In | Holds |
|---|---|---|
| `efex:knowledge` | `AGENTS.md` of the root | the context, under the heading "Context": where its notes and files lie, that an app's agent reads it and never writes it, that the workspace's agent keeps it |
| `efex:apps` | `_agent/AGENTS.md` | the table of apps: name, title, what it is for, where it works |
| `efex:work` | `_agent/AGENTS.md` | the rules of working here, e.g. what "done" means and that an app's folder and command line are the app's |

Each block stands between a start and an end comment, such as
`<!-- efex:knowledge: written by efex, do not edit -->` and `<!-- /efex:knowledge -->`. What stands between
the marks is written again whenever the root changes (`add`, `remove`, `clone`, `link`, …) or its host
starts, so a new version of efex brings its rules into every root. Marks that are missing are added at the
end. Never change these blocks by hand.

Besides, the host writes the agent's role at the top of `_agent/AGENTS.md` from efex's `app.json`
(`chat.instructions`), between marks of its own.

Everything outside the marks is the user's and stays. The root's `AGENTS.md` starts with a section
"The business": who the workspace is for, what it sells, how it speaks. It is written with the user by the
workspace's agent, and changed only with them.

`CLAUDE.md` beside each `AGENTS.md` is a link to it, so Claude Code reads the same text.

## See also

- [[An agent reads AGENTS.md of its folder and every folder above]] — who reads these files
- [[Setting up a workspace takes five steps]] — step 3 is writing the business
- [[efex holds no state of its own]] — why a host start writes the blocks again

Source: README.md, table "In the root" and "Setting a workspace up", step 3; lib/agents_file.py; references/dashboard.md, "What efex writes"
