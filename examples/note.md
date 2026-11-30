# Example: one idea, one note

What the user said: "Wir mahnen nach 14 Tagen, das geht automatisch raus. Die Frist läuft ab dem Zahlungsziel.
Nach weiteren 7 Tagen kommt die zweite Mahnung."

Before writing, `note-search --text "Mahnung"` found the overview `Mahnwesen` and the note
`Zahlungsziel ist 14 Tage netto`. So one new note, linked to both, and a link back from the overview.

```
note-add --title "Rechnungen werden nach 14 Tagen gemahnt" --folder "Finanzen/Mahnwesen" --line="# Rechnungen werden nach 14 Tagen gemahnt" --line="" --line="> Die erste …" …
```

The content, one `--line` per line:

```
# Rechnungen werden nach 14 Tagen gemahnt

> Die erste Mahnung geht 14 Tage nach Fälligkeit automatisch raus.

Gehört zu: [[Mahnwesen]]

Die Frist beginnt mit dem [[Zahlungsziel ist 14 Tage netto|Zahlungsziel]]. Eine zweite Mahnung folgt nach
weiteren 7 Tagen.

## Siehe auch

- [[Zahlungsziel ist 14 Tage netto]] — ab wann die Frist läuft
```

Why this is right:

- The title is the statement itself. "Mahnung" or "Notiz zur Mahnung" would name a topic, not an idea.
- Every sentence is backed by what the user said. Nothing about fees: the user did not mention them.
- It links to a note that exists and to the overview. The overview gets `- [[Rechnungen werden nach 14 Tagen
  gemahnt]]` with `note-write`, so the note does not stand alone.
- The folder is where the user's related notes lie. The links, not the folder, say what belongs together.
