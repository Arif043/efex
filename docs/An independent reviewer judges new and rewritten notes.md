# An independent reviewer judges new and rewritten notes

> Notes written from the user's words or a source are checked by a reviewer that never saw the conversation.

Part of: [[The context]]

Whoever wrote notes also inherits the optimism of having written them. So a reviewer without the conversation
checks them against the user's own words and the rules of the Zettelkasten.

**When.** Required for new notes written from what the user said or from a source, and for a note rewritten in
substance, split or merged. Not needed for a sentence the user dictated word for word, an added link,
`note-rename`, `note-move` or folder changes.

**How.**

1. Finish all writes, run `note-check` and mend what you caused: the reviewer does not repeat what the script checks.
2. `efex.py note-review "<title>" ["<title>" …]` with every note written or changed prints the review package.
3. Start the reviewer: the agent `knowledge-reviewer` in Claude Code, `knowledge_reviewer` in Codex. It gets only the
   lines `Note:`, `Check:`, `Search:`, `Rules:`, `Example:` of the package, the user's words or the source verbatim,
   and the list of what was written, including the original text for substantive edits and the agreed brief for a batch. Nothing from the conversation. Where no subagent can be started, the writer
   runs `note-review --self` with the changed titles, goes through the reviewer's seven points itself and reports a self-review, never `approve`.

**The verdict.**

- `approve`: report it.
- `correct`: work through exactly that list of defects, one round, then `note-check`. No second review without the user.
- `ask-user`: put the questions to the user and write nothing until they answer.

The final message names the verdict as it was: a `correct` that was fixed is not an `approve`.

**When the user corrects.** "I did not say that", "that is two things": mend the note. A correction meant to hold
from then on becomes a rule in `AGENTS.md` of the root, in a section "Rules for the context", written with
the user.

## See also

- [[One idea makes one note]] — the rules the reviewer checks against
- [[Every change of a note is kept as a Git version]] — where a note stands before a correction

Source: references/review.md (all sections)
