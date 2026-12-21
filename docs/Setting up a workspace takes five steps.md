# Setting up a workspace takes five steps

> A workspace is set up by creating a root, hooking in skills, writing the business, adding accounts and installing the service.

Part of: [[The root]]

The steps are written for a coding agent or a person. Every command explains itself:
`python3 scripts/efex.py <command> --help`.

1. **Create the root.** Ask where the workspace lies and for what business, then
   `efex.py --root <folder> init --title "<name>"`.
2. **Take in each skill.** `efex.py --root <folder> add <skill> [<working directory>]`, the skill as a folder,
   a ZIP or a Git address; it is copied into `_skills/`. A skill is an app only with a contract: `add` refuses
   one without `app.json`. Do not write one for a foreign skill
   without the user, since it decides what that skill shows and what its pages may run.
3. **Write the business.** The section "The business" in `AGENTS.md`, with the user. The text is theirs and
   is changed only with them; the three marked blocks are efex's and never written by hand.
4. **One account per person.** `efex.py --root <folder> users add <name>`; the first one is an administrator.
   The user types the password at the terminal: never ask for it in a chat and never pass it as an argument.
5. **Keep it running.** `efex.py --root <folder> service install`. The dashboard is then at
   http://127.0.0.1:8400, and from the LAN at http://<address of this computer>:8400.

For several people or a server, read first where a host may stand, and tell the user that everyone who
signs in shares the same data and the same agents.

## See also

- [[A root is a folder that lists skills as apps]] — what step 1 creates
- [[app.json is the contract between a skill and a host]] — what step 2 requires
- [[efex writes the marked blocks of AGENTS.md, the user writes the business]] — step 3
- [[The first account is an administrator and the last one stays]] — step 4
- [[The service keeps the host running]] — step 5
- [[Where a host stands decides what must be in front of it]] — before setting up for several people

Source: README.md, "Setting a workspace up" and "The service" ("Several people, or a server")
