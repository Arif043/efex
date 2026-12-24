# The context agent compares evidence before editing

> The workspace agent reads the saved notes and their sources before proposing changes.

Part of: [[The context]]

In **Context**, open **Agent** or the chat beside a note. Choose one of six prompts and complete it
before sending. Ask about a decision, give a fact to keep, explore a connection, compare conflicting
claims, find open questions or request a cleanup proposal. A selected note travels with the message
unless you deselect it.

## Local reports

Use the workspace CLI with the following commands. Each report reads the current Markdown files.
No embedding service or external index is involved. The agent still uses the configured model.

| Command | Evidence returned |
|---|---|
| `note-similar --text "delivery terms"` | Up to 20 matches ranked by word overlap in title and body, with shared words |
| `note-related "Delivery"` | Up to 20 neighbours ranked by direct links, shared neighbours and word overlap |
| `note-impact "Delivery"` | Incoming references, outgoing references and missing targets among notes |
| `note-duplicates` | Identical normalised nonempty bodies, or pairs sharing at least three terms with cosine similarity of at least 0.8 |
| `note-sources "Delivery"` | Explicit Source, Quelle or Kaynak labels, including plurals. Omit the title for all notes |
| `note-health` | Counts, structural findings and paths without explicit source labels |
| `note-audit` | Health and duplicate candidates together |

A lexical match may have a different date, unit or price. Synonyms without shared words can be missed.
A missing label does not establish that a claim lacks evidence. The librarian checks proposed connections
and merges. The analyst compares evidence with a goal. Only the workspace agent applies authorised changes.

## Editing one note

Run `note-health "Delivery"` to get the workspace report plus the note's incoming and outgoing links,
its current text in `focus.before` and its revision. Pass `focus.revision` to `note-write "Delivery"
--if-revision REVISION` with the full revised text. If the note changed since the read, the command
rejects the stale revision. Reconcile the current version before trying again. Supply the pre-edit
text to the reviewer for a substantive edit. The plain `note-health` report omits note bodies.

## Before and after a batch

1. Agree on the source, scope, exclusions, sample and acceptance criteria.
2. Run `note-audit --begin "Check the March delivery terms and preserve previous dates"`. Keep the returned run id.
   The workspace stores the brief, structural findings, relative paths and content digests under
   `_agent/.context-audits/`. These local files persist. Keep sensitive source material out of the brief.
3. After writing, run `note-audit --since RUN` with that id. It reports created, removed and edited files and
   introduced, resolved and remaining findings. A rename appears as removal and creation. Concurrent edits
   also appear. Confirm ownership before correcting anything.
4. Use [[An independent reviewer judges new and rewritten notes]]. If a specialist is unavailable, state
   the limitation. `note-review --self "Delivery"` provides the saved text and criteria for a self-review.

## After an interruption

Use `note-audit --runs` to find the original brief and run id, then `note-audit --since RUN`.
Match the brief to the request and compare the saved notes and confirmed rules. An audit records
a starting point. Its presence does not indicate whether a task finished. A damaged baseline appears
in `unreadable`. A later request may have changed the same note.

For a substantive edit, `note-audit --since RUN --before "Delivery"` looks for the original by path
and revision. It returns the current text if unchanged, otherwise the matching local Git version.
Guarded writes keep separate Git versions even when they happen within a minute. If the note moved,
its history is missing or no revision matches, obtain the original separately before review.
Keep completed steps, apply only outstanding authorised edits and ask about conflicting changes.
A confirmed write and an independent review are separate outcomes.

The host snapshots structural findings before a workspace chat turn and checks again after it. Only new
findings go back once. This follows [[A check after every answer gives the agent one more turn]].
In a standalone terminal use the explicit before and after commands. A structural check cannot judge truth.

A confirmed lasting preference may be saved with `note-rule --text "Keep effective dates" --confirmed`.
The rule lives in the workspace's AGENTS.md outside generated sections. The flag records the caller's
attestation. The agent must ask before treating a one-time correction as a lasting preference.

Source: references/context.md, lib/note_analysis.py, lib/note_audit.py, app.json
