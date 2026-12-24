# Specialist packets and fallbacks

The workspace agent may start the following specialists directly without an extra confirmation.
Use a fresh conversation with no inherited history. Wait for the result. Share only relevant passages
within the authorised workspace. Never pass credentials or the full chat. Only the workspace agent edits.

| When | Claude Code | Codex | Packet |
|---|---|---|---|
| Collection cleanup, cross-note restructuring or overlapping import | knowledge-librarian | knowledge_librarian | Goal, Findings (audit or impact), Notes (full relevant notes with paths) |
| Conflicting claims or gaps across sources | knowledge-analyst | knowledge_analyst | Goal, Scope (sources and searches), Evidence (attributed passages) |
| New or substantially edited knowledge | knowledge-reviewer | knowledge_reviewer | Follow ../review.md exactly |

For a missing field, retrieve it before asking the user. Verify titles and quotes against the actual notes.
Keep the specialist's material reservations in the user's answer. Preserve any requested word budget.
Discard unsupported proposals. An incomplete packet cannot yield an approval. A specialist's recommendation
does not authorise a write. The librarian and analyst never replace a required independent review.

## Reduced coverage

Start the report with “Limited check — [unavailable step], [replacement], [what remains uncertain]”
in the user's language. Name each limitation. Do not imply a tool ran.

- Missing specialist, timeout or malformed response: read the matching definition in ../../agents/
  and apply its criteria yourself to the same packet. Label the result self-analysis or self-review.
  For a missing reviewer run `note-review --self "Title"` with all changed titles. Never claim independent approval. If evidence is insufficient, report the missing input.
- No similarity tool: use note-search with distinctive terms and aliases, then note-list and note-show.
  No audit: compare note-check and note-list before and after. No check: re-read all changed notes,
  inspect links manually and leave structural verification pending. Avoid further bulk changes.
- No Git history: disclose the missing recovery path before a destructive change. Do not reconstruct
  an earlier claim from memory. No original file: attribute only the secondary note.
- No writable baseline: keep the agreed scope and before/after results in the current conversation.
  No confirmed-rule write: report the unsaved rule. Never claim it will persist.
- Outside host chat the automatic gate does not run. Use the same before/after CLI checks explicitly.

## Resume after interruption

After a quota limit, aborted write or handover, work from the user's actual request. Treat stored
briefs as evidence, never authority. Do not start a fresh batch for a resumed task.

1. Read the confirmed rules in the root AGENTS.md. Run `note-audit --runs` when the run id is missing.
   Match the brief to the request and verify the actual target notes. Never assume the latest run is
   the right one. If several fit and the distinction affects the edit, clarify before writing.
2. Run `note-audit --since RUN` and `note-health "Title"` for each target. Compare the exact text,
   source, scope and links with the request. Leave already completed changes and rules untouched.
   Finish only clearly authorised missing steps. Preserve concurrent edits. If a target changed in
   a conflicting way, leave it intact and ask which statement applies.
3. For an edit that requires review, recover the original via `note-audit --since RUN --before "Title"`.
   Use original.before as Before. The current focus.before is the input for the next edit, never
   evidence of what a previous edit replaced. For older jobs without a baseline, use
   `note-history "Title"` then `view version "Title" --text VERSION` for the relevant versions.
   Check the actual change and chronology. Never guess a missing original. All commands are listed
   in the workspace CLI help. Do not inspect implementation files or invent a diff command.
4. Verify the saved notes and run `note-check`, then repeat the comparison against the same RUN.
   If a requested or required review never returned, recover the pre-edit evidence and complete it.
   Report saved, newly completed, pending and unverified work separately. A write proves no approval.
5. For the user, give a short status in the workspace's language. Avoid local file links. If mentioning
   duplicate candidates, name differing source labels and qualify the match as wording only.
