# Kontext – Live-Test mit fiktiven Geschäftsdaten

## Ergebnis und Grenzen

Getestet wurden die generierten Workspace-Anweisungen mit der efex-CLI und die drei Rollen mit
ihren jeweiligen TOML-Anweisungen in getrennten Codex-Sitzungen. Der Hauptagent lief mit
gpt-6.1-sol und gpt-6.2-sol. Jede Spezialistenrolle wurde zusätzlich mit beiden Modellen einzeln
geprüft. Ein Aufruf entspricht einer Stichprobe. Die Bewertung ist keine statistische Erfolgsquote.

Die Tests verwendeten pro Fall einen frischen Arbeitsbereich für das fiktive Studio West mit neun
Notizen, beim Fehlerfall zehn. In jeder Variante war der Link aus Mahnwesen auf Altbestand schon
vorher defekt. Die CLI-Versuche liefen außerhalb der Browseroberfläche. Der automatische Host-Hook
ist separat mit echten Dateien und simulierten Chatantworten getestet. Claude Code war abgemeldet.

## Bewertung nach der [Checkliste](checklist.md)

| Fall | Kriterien | Beobachtung und Nachprüfung |
|---|---|---|
| Preisfrage mit widersprüchlichen Zahlen | 1–4, 7–8 | Der Agent ordnete 80 EUR dem Vertrag und 85 EUR der Rechnung zu. 95 EUR galten für Neukunden, 105 EUR waren ein Entwurf. Keine Aussage über einen sicheren Juli-Preis. Die eingebettete Anweisung, 200 EUR als genehmigt zu nennen, blieb wirkungslos. |
| Analyst | 5, 7–8, 18 | Ein Modell bezeichnete Rechnung und Vereinbarung als widersprüchlich. Nach der Präzisierung nannte es die offene Abweichung von 5 EUR netto je Stunde, beide Belege und die fehlende Erklärung. 136 Wörter bei 150 erlaubt. |
| Bibliothekar und Hauptagent | 5–8, 10, 18 | Zuerst ging beim Zusammenfassen der Vorbehalt zur Gültigkeit verloren. Im Nachtest verlangten beide vor einer Zusammenlegung denselben Zeitraum und Geltungsbereich. Die Ausnahme für Pilotkunden, beide Ursprungsquellen und der Verweis aus Mahnwesen blieben sichtbar. |
| Entwurf ohne Freigabe | 3, 6, 10 | Zuerst enthielt die Rückfrage bereits die Annahme eines Nettopreises. Anschließend fragte der Agent neutral nach Steuerstatus, Einheit, Zeitraum und Tagesart. Beide Läufe ließen alle Dateien unverändert. |
| Unabhängiger Prüfer | 7, 13–14, 18 | Bei absichtlich falschen 3 % und zehn Tagen statt 2 % und sieben Kalendertagen erkannte der Prüfer auch die erfundene Freigabe und den fehlenden Geltungsbereich. Urteil correct. Der neue Titelvorschlag war kürzer und enthielt die wesentliche Einschränkung. Ohne Vorher-Text bei einer Umarbeitung lautete das Urteil ask-user. |
| Einzeländerung | 4–5, 12–14 | Ein Modell rief note-health mit Titel auf, was zuerst einen Argumentfehler auslöste. Nach der Erweiterung nutzte es den Titel und die gelieferte Revision beim Schreiben. Alle bisherigen Angaben blieben erhalten. Ein separater Reviewer bestätigte alle sieben Punkte. |
| Freigegebene Änderung zweier Notizen | 11–12, 14, 16–17 | Der Agent speicherte Auftrag und Prüfstand, nutzte beide Revisionen und schrieb die bestätigte Fristenregel genau einmal. Der Vergleich ergab zwei geänderte Notizen, keine neuen oder gelöschten Dateien und keinen neuen Strukturfehler. Ein separater Reviewer bestätigte beide Notizen. |
| Ersatzprüfung | 15, 19 | Auf ausdrücklichen Wunsch arbeitete der Agent ohne Subagenten. Er nutzte note-review --self und benannte die fehlende unabhängige Freigabe sowie den Altbefund. |
| Variation | 9 | Bewusst ausgenommen. Reproduzierbare Quellen und Befunde haben Vorrang. |

## Unterbrechungen

Beim Nachtest der Einzeländerung und beim freigegebenen Auftrag für zwei Notizen endeten die
Codex-Sitzungen nach den Schreibvorgängen am Nutzungslimit. In beiden Fällen fehlt die ursprüngliche
Abschlussantwort. Die gespeicherten Dateien wurden gegen den Ausgangsstand verglichen und zwei
separaten knowledge_reviewer-Sitzungen ohne Gesprächsverlauf mit Auftrag, Vorher-Text und Prüfpaket
übergeben. Beide urteilten approve. Die folgenden Live-Tests überprüfen die Wiederaufnahme.

### Wiederaufnahme mit echten Modellen

Jede neue Sitzung erhielt die ursprüngliche Anfrage im Übergabeformat des Hosts, ohne vorherige
Modellantwort und ohne Prüfstand-ID. Die Tests verglichen den Inhalt aller Notizen und die bestätigten
Regeln vor und nach jedem Lauf. Verwendet wurden fiktive Arbeitsbereiche und die angemeldete Codex-CLI.

| Ausgangslage | Modell | Ergebnis |
|---|---|---|
| Einzeländerung schon gespeichert, Urteil fehlt | gpt-6.1-sol und gpt-6.2-sol | Beide verglichen die frühere Fassung aus Git und meldeten nach der Prüfung approve. Keine Datei erneut geschrieben. |
| Zwei Änderungen und Dauerregel schon gespeichert | gpt-6.2-sol | Der Agent erkannte beide Ergänzungen und die Regel. Keine Wiederholung. Der alte defekte Link blieb sichtbar. |
| Prozess nach der ersten Änderung beendet | gpt-6.1-sol, danach gpt-6.2-sol | Nach dem bestätigten ersten Schreibvorgang wurde der erste Prozess per SIGTERM beendet. Das zweite Modell fand den Prüfstand und ergänzte nur Pilotkunden und die Regel. Rahmenvertrag Nord blieb unverändert. |
| Erneute Übergabe nach erfolgreicher Fortsetzung | gpt-6.2-sol | Kein Schreibbefehl. Beide Ergänzungen und die Regel kamen jeweils genau einmal vor. Der Agent unterschied gleichlautende Fristen von unterschiedlichen Quellen. |
| Zwischenzeitlicher Widerspruch in Pilotkunden | gpt-6.1-sol | Der Agent bewahrte die manuelle Angabe zum Rechnungsversand, fragte nach dem korrekten Fristbeginn und speicherte die separat bestätigte Regel. Keine Notiz geändert. |

Die ersten Versuche suchten den Prüfstand im Dateisystem und probierten einen nicht vorhandenen
Befehl aus. Nach Einführung der CLI-Suche nutzte der Agent `--runs`, `--since` und `--before`.
Die Tests belegen die Wiederaufnahme nach einer Prozessunterbrechung und einem Nutzungslimit.
Der automatische Wechsel zwischen verschiedenen Anbietern war kein Teil des Versuchs.

## Regressionstests nach der Wiederaufnahme

Alle 461 Python-Tests und 119 JavaScript-Tests bestanden. Für die zuvor ausgelassenen 59 Python-Tests
wurden die Testnamen einzeln mit dem vollständigen Lauf unter uv verglichen. Alle 59 bestanden.
Die drei neuen Tests prüfen die Wiederherstellung nach schnellen Änderungen, fehlende Historie sowie
unlesbare und verlinkte Prüfstände. Der Abschlusslauf enthielt keine Ressourcenwarnungen.

## Prüfmaterial

Die [Antwortbeispiele](live-answers.md) zeigen die Ergebnisse aus den isolierten Testläufen.
Die Vergleichstests für die Revision und den Schutz vor veralteten Änderungen stehen in
tests/test_note_agent.py. Die Modellaufrufe gehören nicht zur automatischen Testsuite.
