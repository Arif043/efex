"""The workspace of the demo: a café with notes, files, automations and what waits in its inbox, made with the
same commands a person or an agent would use. Everything in it is made up.

    python3 demo/seed.py <empty folder>
"""
from __future__ import annotations

import os
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME / "lib"))

from desk import Desk, Inbox, Runs  # noqa: E402
from host.agents import Used  # noqa: E402
from record import Record  # noqa: E402
from usage import Usage  # noqa: E402

TITLE = "Café Lindenblatt"

# folder, title, content. Every note is one idea, linked as the Zettelkasten wants it.
NOTES = [
    ("", "Café Lindenblatt", """# Café Lindenblatt

> Ein Café mit eigener Backstube in der Altstadt: Frühstück, Kuchen und Kaffee aus einer kleinen Rösterei.

## Angebot
- [[Die Herbstkarte gilt ab dem 1. Oktober]]
- [[Kuchen werden jeden Morgen frisch gebacken]]

## Abläufe
- [[Der Kaffee wird jeden Freitag bei der Rösterei bestellt]]
- [[Der Wochenplan steht jeden Montag um 9 Uhr]]

## Team
- [[Mia leitet die Backstube]]
- [[Jonas plant den Service]]
"""),
    ("Angebot", "Die Herbstkarte gilt ab dem 1. Oktober", """# Die Herbstkarte gilt ab dem 1. Oktober

> Vom 1. Oktober bis Ende November gibt es Kürbissuppe, Zwetschgenkuchen und Chai mit Hafermilch.

Gehört zu: [[Café Lindenblatt]]

Die Preise stehen in der Datei „Speisekarte Herbst“. Der Zwetschgenkuchen kommt aus der Backstube
([[Kuchen werden jeden Morgen frisch gebacken]]).
"""),
    ("Angebot", "Kuchen werden jeden Morgen frisch gebacken", """# Kuchen werden jeden Morgen frisch gebacken

> Ab 5:30 Uhr backt die Backstube drei Kuchen und zwei Bleche Brötchen; was abends übrig ist, geht an die Tafel.

Gehört zu: [[Café Lindenblatt]]

Verantwortlich ist [[Mia leitet die Backstube]]. Am Wochenende kommt ein vierter Kuchen dazu.
"""),
    ("Abläufe", "Der Kaffee wird jeden Freitag bei der Rösterei bestellt", """# Der Kaffee wird jeden Freitag bei der Rösterei bestellt

> Freitags bis 10 Uhr geht die Bestellung an die Rösterei Bergfeld, geliefert wird am Dienstag.

Gehört zu: [[Café Lindenblatt]]

Üblich sind 12 kg Hausmischung und 3 kg Espresso. Die Automation „Bestellung Rösterei“ bereitet die
Bestellung vor; sie geht erst nach einer Freigabe raus.
"""),
    ("Abläufe", "Der Wochenplan steht jeden Montag um 9 Uhr", """# Der Wochenplan steht jeden Montag um 9 Uhr

> Montags um 9 Uhr schreibt der Agent den Wochenplan aus Schichten, Bestellungen und Terminen.

Gehört zu: [[Café Lindenblatt]]

Die Schichten plant [[Jonas plant den Service]].
"""),
    ("Team", "Mia leitet die Backstube", """# Mia leitet die Backstube

> Mia verantwortet Rezepte, Einkauf für die Backstube und die Frühschicht.

Gehört zu: [[Café Lindenblatt]]

Siehe [[Kuchen werden jeden Morgen frisch gebacken]].
"""),
    ("Team", "Jonas plant den Service", """# Jonas plant den Service

> Jonas schreibt die Schichten des Service und ist Ansprechpartner für Reservierungen.

Gehört zu: [[Café Lindenblatt]]

Gruppen ab acht Personen reservieren bei ihm, siehe [[Der Wochenplan steht jeden Montag um 9 Uhr]].
"""),
]

FILES = [
    ("Angebot", "Speisekarte Herbst.txt", """Speisekarte Herbst – Café Lindenblatt

Kürbissuppe mit Brot ........ 6,50 €
Zwetschgenkuchen ............ 4,20 €
Käsekuchen .................. 3,90 €
Chai mit Hafermilch ......... 4,10 €
Cappuccino .................. 3,40 €
"""),
    ("Lieferanten", "Lieferanten.csv", """Name;Was;Bestelltag;Kontakt
Rösterei Bergfeld;Kaffee;Freitag;bestellung@beispiel.test
Hof Sonnenwiese;Milch, Eier;täglich;hof@beispiel.test
Mühle am Bach;Mehl;Mittwoch;muehle@beispiel.test
"""),
    ("", "Öffnungszeiten.txt", """Montag bis Freitag  7:30 – 18:00
Samstag             8:30 – 18:00
Sonntag             9:00 – 17:00
"""),
]

AUTOMATIONS = [
    ["--title", "Bestellung Rösterei", "--cron", "0 8 * * 5", "--mode", "confirm",
     "--prompt", "Bereite die Kaffeebestellung bei der Rösterei vor, nach den Mengen der letzten Wochen."],
    ["--title", "Wochenplan", "--cron", "0 9 * * 1", "--mode", "auto",
     "--prompt", "Schreib den Wochenplan aus Schichten, Bestellungen und Terminen."],
    ["--title", "Reste an die Tafel", "--at", "17:30", "--mode", "auto", "--paused",
     "--prompt", "Melde der Tafel, was von den Kuchen übrig ist."],
]


AUTHOR = "Mia"  # who wrote the notes, as their versions say: one of the café, never who builds the demo


def efex(root: Path, *args: str) -> None:
    subprocess.run([sys.executable, str(HOME / "scripts" / "efex.py"), "--root", str(root), *args], check=True,
                   stdout=subprocess.DEVNULL, env={**os.environ, "HOST_USER": AUTHOR})


def seeded(root: Path) -> Path:
    root.mkdir(parents=True, exist_ok=True)
    if any(root.iterdir()):
        raise SystemExit(f"{root} is not empty")
    efex(root, "init", "--title", TITLE)
    efex(root, "setup", "--done")
    for folder, title, text in NOTES:
        efex(root, "note-add", "--title", title, *(["--folder", folder] if folder else []), "--text", text)
    sources = root.parent / f"{root.name}-files"
    sources.mkdir(exist_ok=True)
    for folder, name, text in FILES:
        (sources / name).write_text(text, encoding="utf-8")
        efex(root, "file-add", "--from", str(sources / name), *(["--folder", folder] if folder else []))
    for automation in AUTOMATIONS:
        efex(root, "automation-add", *automation)
    desk = Desk(root)
    runs = Runs(desk)
    done = runs.start("wochenplan", "", "Schreib den Wochenplan aus Schichten, Bestellungen und Terminen.")
    runs.finish(done, "done", "Der Wochenplan steht: 14 Schichten, Lieferung der Rösterei am Dienstag, Gruppe von 12 am Samstag um 15 Uhr.")
    usage = Usage(desk)
    for back, (read, written) in enumerate(((410_000, 6_200), (930_000, 14_100), (620_000, 9_800), (1_240_000, 17_500), (380_000, 5_100), (870_000, 12_300))):
        for app, agent, part in (("efex", "claude", 1), ("efex", "codex", 0.4)):
            usage.add(app, "c", f"run-{done}" if back % 2 == 0 else "c", agent, "", "", True,
                      Used(int(read * part), int(read * part * 0.8), int(written * part), read * part / 2_000_000 if agent == "claude" else None))
        desk.run("update usage set time = ? where id > ?", (datetime.now() - timedelta(days=back)).isoformat(timespec="seconds"), back * 2)
    inbox = Inbox(desk)
    inbox.add("approval", "bestellung-roesterei", "Bestellung Rösterei: 08:00",
              "12 kg Hausmischung und 3 kg Espresso bei der Rösterei Bergfeld bestellen, Lieferung Dienstag.",
              {"prompt": "Bestelle 12 kg Hausmischung und 3 kg Espresso bei der Rösterei Bergfeld."})
    inbox.add("notice", "wochenplan", "Wochenplan: done", "Der Wochenplan steht: 14 Schichten, Lieferung am Dienstag.",
              {"run": done, "state": "done", "name": "Wochenplan"})
    record = Record(desk)
    record.add("_", "info", "automation", "Wochenplan ran by its schedule")
    record.add("_", "info", "inbox", "Bestellung Rösterei waits for an answer")
    return root


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    print(seeded(Path(sys.argv[1]).resolve()))
