# Example: material with several ideas becomes several notes

What the user said: "Halt fest: Skonto gibt es bei Zahlung in 7 Tagen, 2 Prozent. Stammkunden mahnen wir erst
nach 30 Tagen. Und der Betriebsausflug ist am 12. Juni."

Wrong: one note "Notizen vom Montag" with all three. It names no idea, and none of the three is found again.

Right: three ideas, three decisions, told to the user in one or two lines before writing.

| Idea | Decision |
|---|---|
| Skonto 2 % bei Zahlung in 7 Tagen | new note `Skonto bei Zahlung in 7 Tagen`, linked to `Zahlungsziel ist 14 Tage netto` and from `Mahnwesen` |
| Stammkunden werden erst nach 30 Tagen gemahnt | `note-search` finds `Rechnungen werden nach 14 Tagen gemahnt`: an exception to it. New note `Stammkunden werden erst nach 30 Tagen gemahnt`, linked both ways |
| Betriebsausflug am 12. Juni | no related note. Ask the user where it belongs, or write it and name it in the answer as standing alone |

Why this is right:

- The second idea touches a note that exists. It is linked there, so whoever reads the rule also finds the
  exception. Writing the exception into the old note would be right too if it were one sentence.
- The third idea is not forced into a topic it does not belong to. A note that stands alone is named, not hidden.
- The year of "12. Juni" was not said: the note says "12. Juni" and marks the year as open, it does not guess.
