# Independent review

Whoever wrote the notes also inherits the optimism of having written them. So a reviewer without the
conversation checks them against the user's own words and the rules of the Zettelkasten.

## When

| What was done | Review |
|---|---|
| New notes written from what the user said or from a source | required |
| A note rewritten in substance, split or merged | required |
| A sentence the user dictated word for word, a link added, `note-rename`, `note-move`, folders | not needed |

## Procedure

1. Finish all writes. Run `note-check`: mend what you caused first, the reviewer does not repeat what the script checks.
2. Run `aios.py note-review "<title>" ["<title>" …]` with every note written or changed. It prints the
   review package with the root in every command.
3. Start the reviewer (Claude Code: agent `knowledge-reviewer`; Codex: agent `knowledge_reviewer`). Where no
   subagent can be started, go through its seven points yourself and report the result as a self-review, never
   as `approve`. You may start it without asking the user.
   Give it exactly this, nothing from the conversation:

   ```
   <the lines Note:, Check:, Search:, Rules:, Example: from the review output>

   What the user said or the source, verbatim:
   <unchanged>

   Written in this run:
   <e.g. new: "Skonto bei Zahlung in 7 Tagen"; changed: "Mahnwesen" (link added)>
   ```

4. Act on the verdict:
   - `approve`: report it.
   - `correct`: work through the list of defects, exactly one round and only this list, with `note-write`,
     `note-rename`, `note-add` or `note-remove` (a note you wrote in this run only). Then `note-check`. No second review without
     the user.
   - `ask-user`: put the questions to the user. Write nothing until they answer.
5. The final message names the verdict in its real extent: the points that were not yes, what was fixed and
   what stays open. A `correct` that was fixed is not an `approve`.

If a round fixes nothing, stop and report. With the user present, they decide about further rounds.

## When the user corrects you

"I did not say that", "that is two things", "that was there already": mend the note. A correction that should
hold from now on becomes a rule in `AGENTS.md` of the root, in a section "Rules for the knowledge base", written
with the user: that file is read at the start of every run.
