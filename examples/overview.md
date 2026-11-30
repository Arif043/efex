# Example: an overview note

A topic with three or more notes gets an overview instead of a table of contents. It states the topic in one
sentence and groups the links; it holds hardly any knowledge of its own.

```
# Mahnwesen

> Alles dazu, wie und wann wir offene Rechnungen anmahnen.

## Fristen

- [[Zahlungsziel ist 14 Tage netto]] — ab wann eine Rechnung fällig ist
- [[Rechnungen werden nach 14 Tagen gemahnt]] — wann die erste Mahnung rausgeht

## Kosten

- [[Ab der zweiten Mahnung fallen 5 Euro Mahngebühr an]]

## Offen

- [[Mahnsperre für Stammkunden]] — geplant, noch nicht entschieden
```

Why this is right:

- Each link has a few words that say why one would follow it.
- What is not decided is marked as open, in words. A link to a note not written yet is allowed here only
  because the note is written in the same answer; otherwise `check` reports it.
- When a new note on the topic is written, its line is added here with `note-write` (the whole content, changed).
