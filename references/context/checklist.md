# Kontext-Agent – Prüfung der 19 Kriterien für starke Skills

Die Prüfung kombiniert Codeprüfung, Regressionstests und [Live-Tests mit zwei Modellen](live-tests.md). Eine Arbeitsregel belegt, was ein Agent tun soll. Sie garantiert keine Modellantwort.

| Nr. | Kriterium | Ergebnis und Nachweis |
|---|---|---|
| 1 | Auslöser | app.json und context.md erfassen auch Beschwerden und Anfragen ohne Fachwort. Sechs Einstiege im Chat. |
| 2 | Kompakter Router | references/context.md verteilt sechs Aufgabenarten. efex lädt ihn über die generierten Agentenanweisungen. |
| 3 | Hausregeln | Auftragsumfang, Vorrang der Nutzervorgaben und Trennung von Quellen und Anweisungen stehen am Anfang. |
| 4 | Ladereihenfolge | Arbeitsbereich, Aufgabenanleitung, Beispiel und abschließende Qualitätsregeln. Pfade durch Tests geprüft. |
| 5 | Skripte | Sieben Analysebefehle in lib/note_analysis.py und lib/note_audit.py mit JSON-Ausgabe. |
| 6 | Beispiele | examples/context.md ergänzt Notiz, Übersicht und Aufteilung um Quellenvergleich, Import und Korrekturen. |
| 7 | Messbare Regeln | 200 Zeilen, eindeutige Titel, keine offenen Linkziele. Inhaltliche Genauigkeit prüft der Reviewer. |
| 8 | Typische Fehler | quality.md und Beispiele behandeln erfundene Schlüsse, vorschnelle Treffer und unbelegte Links. |
| 9 | Zufallsvariation | Bewusst ausgenommen. Gleiche Quellen sollen reproduzierbare Ergebnisse liefern. Der Test vergleicht wiederholte Ausgaben. |
| 10 | Rückfragen und Vorschau | intake.md verlangt bei umfangreichen Änderungen einen Ausschnitt und eine Entscheidung bei echten Alternativen. |
| 11 | Arbeitsauftrag | note-audit --begin speichert den vereinbarten Umfang. --since gibt ihn mit den Änderungen zurück. |
| 12 | Prüfung am Ergebnis | Host-Hook über app.json mit fresh und note-audit --gate. Test mit echtem CLI und simulierten Antworten. Im Terminal explizit prüfen. |
| 13 | Unabhängiger Prüfer | knowledge-reviewer erhält ein separates Paket und liefert approve, correct oder ask-user. Im Live-Test erkannte der Prüfer falsche Konditionen und verlangte bei fehlendem Ausgangstext eine Rückfrage. |
| 14 | Abschlussbedingung | review.md fordert das tatsächliche Urteil und offene Punkte. Der Host gibt höchstens eine automatische Nachbesserung. |
| 15 | Ersatzabläufe | specialists.md verlangt einen sichtbaren Hinweis bei Ausfällen. Ungültige Prüfstände und Selbstprüfung getestet. Die Live-Tests decken Prozessabbruch, erneuten Start und konkurrierende Änderungen ab. |
| 16 | Projektzustand | Prüfstände in _agent/.context-audits, bestätigte Regeln in AGENTS.md des Arbeitsbereichs. Der Abgleich mit Git liefert nur die zur Prüfsumme passende Ausgangsfassung. |
| 17 | Lernen | note-rule --confirmed übernimmt die bestätigte Regel einmalig. Der Test regeneriert die Anweisungen und prüft den Erhalt. |
| 18 | Zwei Agentenformate | Drei Markdown-Definitionen erzeugen drei Codex-Rollen mit Lesesandbox. Der Vertragstest prüft die Übereinstimmung. |
| 19 | Start und Ausfall | specialists.md erlaubt den Start und beschreibt die Eigenprüfung. note-review --self liefert die gespeicherten Texte ohne Freigabe. |

## Prüfumfang

- Die Tests in tests/test_note_agent.py verwenden temporäre Arbeitsbereiche, echte Dateien und CLI-Befehle.
- tests/test_notes_contract.py und tests/test_shared.py prüfen die Einbindung in efex.
- Die lokale Browserdemo zeigt die sechs deutschen Einstiege. Die Demo nutzt vorgefertigte Antworten.
- Codex lief mit gpt-6.1-sol und gpt-6.2-sol. Für Claude Code war keine Anmeldung aktiv.
