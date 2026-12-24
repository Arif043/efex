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
2. Run `efex.py note-review "<title>" ["<title>" …]` with every note written or changed. It prints the
   review package with the root in every command.
3. Start the reviewer (Claude Code: agent `knowledge-reviewer`; Codex: agent `knowledge_reviewer`). Where no
   subagent can be started, run `note-review --self "<title>" ["<title>" …]`, go through its seven points yourself and report the result as a self-review, never
   as `approve`. You may start it without asking the user.
   Give it exactly this, nothing from the conversation:

   ```
   <the lines Note:, Check:, Search:, Rules:, Example: from the review output>

   What the user said or the source, verbatim:
   <unchanged>

   Written in this run:
   Before: <for each substantive edit, title and verbatim pre-edit focus.before from note-health>
   <for a batch include the agreed brief, exclusions and actual file changes from note-audit --since>
   <e.g. new: "Skonto bei Zahlung in 7 Tagen"; changed: "Mahnwesen" (link added)>
   ```

For a read-only evaluation report the verdict without making changes. For an edit, supply Before
from the actual pre-edit read, including for self-review. Never substitute the saved result for Before.
Retrieve missing packet fields yourself when possible. Only report an independent verdict after receiving it.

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
hold from now on becomes a rule in `AGENTS.md` of the root, in a section "Rules for the context", written
with the user. Use `note-rule --text "confirmed wording" --confirmed` only for this explicit agreement.
The next run reads it from the workspace. A one-time factual correction changes only the note.
For missing tools or malformed verdicts follow context/specialists.md.
