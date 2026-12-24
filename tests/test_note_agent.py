"""Context agent workflows using a disposable workspace and the real CLI and host gate."""
import json
import shutil
import unittest

from test_efex import HOME
from test_notes import NotesBase
from host import load
from host.chat import Gate
from host.cli import Cli


class TestContextAgent(NotesBase):
    def result(self, *args):
        code, out, err = self.run_cli(*args)
        self.assertEqual(code, 0, err)
        return json.loads(out)

    def test_focused_health_supplies_review_evidence_and_checks_the_revision_before_writing(self):
        before = "Nord zahlt 80 EUR netto je Stunde. [[Vertrieb]]\nQuelle: Vertrag N-14"
        ref = self.note("Rahmenvertrag Nord", before)
        self.note("Vertrieb", "[[Rahmenvertrag Nord]]")
        report = self.result("note-health", "Rahmenvertrag Nord")
        focus = report.pop("focus")
        self.assertEqual(report, self.result("note-health"))
        self.assertEqual(focus["before"], before)
        self.assertEqual(focus["incoming"][0]["title"], "Vertrieb")
        self.assertEqual(self.result("note-health", ref)["focus"], focus)
        changed = before + "\nDer Vertrag verlängert sich nicht automatisch."
        self.assertEqual(self.run_cli("note-write", ref, "--if-revision", focus["revision"], "--text", changed)[0], 0)
        code, _, err = self.run_cli("note-write", ref, "--if-revision", focus["revision"], "--text", "Lost")
        self.assertEqual(code, 2)
        self.assertIn("reconcile", err)
        self.assertEqual(self.result("note-health", ref)["focus"]["before"], changed)
        self.assertEqual(self.run_cli("note-health", "Missing")[0], 2)

    def test_find_evidence_links_and_two_hop_connections(self):
        first = self.note("Preise", "Stundensatz für Planung 95 Euro. [[Angebot|Details]]\nQuelle: Preisliste, S. 2")
        self.note("Angebot", "Siehe [[Kunde]] und [[Offen]].")
        self.note("Kunde", "Rahmenvertrag")
        self.note("Archiv", "Siehe [[Preise#Januar]]")
        self.note("Wetter", "Regenschauer")
        matches = self.result("note-similar", "--text", "STUNDENSATZ Planung")["matches"]
        self.assertEqual([m["title"] for m in matches], ["Preise"])
        self.assertEqual(matches[0]["terms"], ["planung", "stundensatz"])
        impact = self.result("note-impact", first)
        self.assertEqual(impact["incoming"][0]["title"], "Archiv")
        self.assertEqual(impact["outgoing"][0]["title"], "Angebot")
        self.assertEqual(self.result("note-impact", "Angebot")["missing"], ["Offen"])
        related = self.result("note-related", "Preise")
        self.assertEqual(related["total"], 3)
        self.assertEqual(related["related"][-1]["via"], ["Angebot"])
        self.assertEqual(self.result("note-sources", first)["notes"][0]["sources"], ["Preisliste, S. 2"])
        self.assertEqual(len(self.result("note-health")["without_source_label"]), 4)

    def test_duplicate_candidates_are_reproducible_and_never_merged(self):
        self.note("Satz A", "# Satz A\nPlanung kostet ab Januar genau 90 Euro netto.\n**Quelle:** A")
        self.note("Satz B", "# Satz B\nPlanung kostet ab Januar genau 90 Euro netto.\nSource: B")
        self.note("Satz C", "Planung kostet ab Januar genau 95 Euro netto.\nKaynak: C")
        self.note("Leer")
        self.note("Leer 2")
        pairs = self.result("note-duplicates")["candidates"]
        self.assertEqual([pair["same_body"] for pair in pairs], [True, False, False])
        self.assertEqual(self.result("note-audit")["candidates"], pairs)
        self.assertEqual(self.result("note-health")["notes"], 5)
        self.assertEqual([n["sources"] for n in self.result("note-sources")["notes"] if n["sources"]], [["A"], ["B"], ["C"]])
        self.assertFalse((self.root / "_agent/.context-audits").exists())

    def test_a_batch_separates_old_new_resolved_and_concurrent_changes(self):
        a = self.note("A", "[[B]] [[Alt]] [[Zu beheben]]")
        self.note("B", "[[A]]")
        self.note("Entfernen", "[[A]]")
        start = self.result("note-audit", "--begin", "Nur die Verweise in A")
        self.run_cli("note-write", a, "--text", "[[B]] [[Alt]] [[Neu]]")
        self.run_cli("note-remove", "Entfernen")
        (self.base / "Extern.md").write_text("[[A]]")
        result = self.result("note-audit", "--since", start["run"])
        self.assertEqual(result["brief"], "Nur die Verweise in A")
        changes = result["changes"]
        self.assertEqual(changes["edited"], ["A.md"])
        self.assertEqual(changes["created"], ["Extern.md"])
        self.assertEqual(changes["removed"], ["Entfernen.md"])
        for group, target in [("introduced", "Neu"), ("remaining", "Alt"), ("resolved", "Zu beheben")]:
            self.assertEqual([i["target"] for i in changes[group]], [target])
        self.assertEqual(self.result("note-audit", "--since", start["run"]), result)

    def test_the_host_only_returns_new_structural_findings(self):
        self.note("Archiv", "[[Alt]]")
        app = load(HOME)
        gate = Gate(app, Cli(app, self.root))
        gate.look()
        self.assertEqual(gate(), "")
        self.run_cli("note-write", "Archiv", "--text", "[[Alt]] [[Neu]]")
        self.assertIn('"target": "Neu"', gate())
        self.assertNotIn('"target": "Alt"', gate())
        self.note("Neu", "[[Archiv]]")
        self.assertEqual(gate(), "")

    def test_a_real_cli_edit_in_chat_gets_one_correction_and_preserves_old_findings(self):
        from host.agents import AgentChat, GATE, Pool, TEXT
        from host.agents.fakes import FakeAgent, FakeProcess
        self.note("Bestand", "[[Alt]]")
        app = load(HOME)
        gate = Gate(app, Cli(app, self.root))
        processes = []

        def answer(*args, **kwargs):
            reply = FakeProcess(["id context\n", "say done\n"])
            processes.append(reply)
            return reply

        chat = AgentChat([FakeAgent()], Pool(), self.root / "_agent", gate=gate, before=gate.look, spawn=answer)
        events = []
        for event in chat.stream("fake", "Verknüpfe Vertrag und Tarif", "context"):
            events.append(event)
            if event.kind == TEXT and len(processes) == 1:
                self.note("Rahmenvertrag", "[[Bestand]] [[Tarif]]")
            elif event.kind == TEXT:
                self.note("Tarif", "80 Euro pro Stunde. [[Rahmenvertrag]]")
        self.assertEqual([e.kind for e in events if e.kind in (TEXT, GATE)], [TEXT, GATE, TEXT])
        self.assertIn("Tarif", processes[1].given)
        self.assertNotIn('"target": "Alt"', processes[1].given)
        self.assertEqual(self.result("note-health")["issues"][0]["target"], "Alt")

    @unittest.skipUnless(shutil.which("git"), "no Git on this computer")
    def test_resume_finds_the_exact_original_despite_multiple_rapid_edits(self):
        title = "Rahmenvertrag Nord"
        self.note(title, "Erste Fassung")
        self.run_cli("note-write", title, "--text", "Gültig bis Juni")
        batch = self.result("note-audit", "--begin", "Nord ergänzen")["run"]
        for change in ("Gültig bis Juni. N-16", "Gültig bis Juni. N-16 und P-11"):
            revision = self.result("note-health", title)["focus"]["revision"]
            self.assertEqual(self.run_cli("note-write", title, "--if-revision", revision, "--text", change)[0], 0)
        other = self.result("note-audit", "--begin", "Anderer Auftrag")["run"]
        runs = self.result("note-audit", "--runs")["runs"]
        self.assertEqual({row["run"] for row in runs}, {batch, other})
        self.assertNotIn("Gültig bis Juni", str(runs))
        old = self.result("note-audit", "--since", batch, "--before", title)
        self.assertEqual(old["original"]["before"], "Gültig bis Juni")
        self.assertEqual(old["changes"]["edited"], [title + ".md"])
        self.assertIn("version", old["original"])
        self.assertEqual(self.result("note-audit", "--since", other, "--before", title)["original"]["before"], change)

    def test_resume_refuses_unverified_evidence_and_never_initialises_history(self):
        (self.base / "Plan.md").write_text("Vertrag")
        run = self.result("note-audit", "--begin", "Prüfen")["run"]
        (self.base / "Plan.md").write_text("Andere Fassung")
        (self.base / "Neu.md").write_text("Neu")
        for title in ("Plan", "Neu"):
            self.assertEqual(self.run_cli("note-audit", "--since", run, "--before", title)[0], 2)
        self.assertEqual(self.run_cli("note-audit", "--begin", "Fehler", "--before", "Plan")[0], 2)
        self.assertEqual(len(self.result("note-audit", "--runs")["runs"]), 1)
        self.assertFalse((self.base / ".git").exists())

    def test_discovery_reports_broken_baselines_without_following_symlinks(self):
        self.assertEqual(self.result("note-audit", "--runs"), {"runs": [], "unreadable": []})
        run = self.result("note-audit", "--begin", "Nur A")["run"]
        folder = self.root / "_agent/.context-audits"
        (folder / ("a" * 32 + ".json")).write_text("{}")
        (folder / ("b" * 32 + ".json")).symlink_to(folder / (run + ".json"))
        found = self.result("note-audit", "--runs")
        self.assertEqual(found["unreadable"], ["a" * 32, "b" * 32])
        self.assertEqual([x["run"] for x in found["runs"]], [run])
        self.assertEqual(self.run_cli("note-audit", "--since", "b" * 32)[0], 2)

    def test_missing_or_corrupt_baselines_and_unusable_queries_are_visible(self):
        for command in [("note-audit", "--since", "../other"), ("note-audit", "--since", "0" * 32),
                        ("note-audit", "--begin", " "), ("note-related", "Missing"), ("note-similar", "--text", " ")]:
            self.assertEqual(self.run_cli(*command)[0], 2)
        run = self.result("note-audit", "--begin", "Check")["run"]
        (self.root / f"_agent/.context-audits/{run}.json").write_text("bad")
        self.assertEqual(self.run_cli("note-audit", "--since", run)[0], 2)

    def test_no_ambiguous_source_is_chosen(self):
        self.note("Plan")
        (self.base / "Alt").mkdir()
        (self.base / "Alt/plan.md").write_text("Quelle: Alt")
        for cmd in ("note-impact", "note-related", "note-sources"):
            self.assertEqual(self.run_cli(cmd, "Plan")[0], 2)
        self.assertEqual(self.result("note-health")["counts"]["duplicate"], 1)
        self.assertEqual(self.run_cli("note-write", "Plan", "--text", "Wrong file")[0], 2)
        self.assertEqual((self.base / "Plan.md").read_text().strip(), "")
        self.assertEqual((self.base / "Alt/plan.md").read_text(), "Quelle: Alt")

    def test_self_review_shows_the_actual_saved_notes_without_an_independent_verdict(self):
        self.note("Regel", "Frist: 14 Werktage. [[Quelle]]")
        self.note("Quelle", "Vertrag, Absatz 3. [[Regel]]")
        code, out, err = self.run_cli("note-review", "--self", "Regel", "Quelle")
        self.assertEqual(code, 0, err)
        self.assertIn("Self-review only", out)
        self.assertIn("14 Werktage", out)
        self.assertIn("Vertrag, Absatz 3", out)
        self.assertIn("note-check", out)
        self.assertNotIn("Verdict: approve", out)
        self.assertEqual(self.run_cli("note-review", "--self", "Unbekannt")[0], 2)

    def test_confirmed_preferences_survive_regeneration_and_stay_out_of_business(self):
        from agents_file import business
        rule = "Immer Werktage und Kalendertage unterscheiden."
        self.assertEqual(self.run_cli("note-rule", "--text", rule)[0], 2)
        self.assertNotIn(rule, (self.root / "AGENTS.md").read_text())
        for _ in range(2):
            self.assertEqual(self.run_cli("note-rule", "--text", rule, "--confirmed")[0], 0)
            self.run_cli("link")
        self.assertEqual((self.root / "AGENTS.md").read_text().count(rule), 1)
        self.assertEqual(business(self.root), "")
        self.assertEqual(self.run_cli("note-rule", "--text", "X\n## The business", "--confirmed")[0], 2)

    def test_specialists_and_fallbacks_reachable_from_the_generated_instructions(self):
        guide = HOME / "references/context.md"
        self.assertIn(str(guide), (self.root / "_agent/AGENTS.md").read_text())
        for topic in ("lookup", "intake", "connections", "conflicts", "gaps", "maintenance", "quality", "specialists"):
            self.assertIn(f"context/{topic}.md", guide.read_text())
            self.assertTrue((guide.parent / "context" / f"{topic}.md").is_file())
        fallback = (guide.parent / "context/specialists.md").read_text()
        self.assertIn("self-review", fallback)
        for role in ("analyst", "librarian", "reviewer"):
            self.assertIn(f"knowledge_{role}", fallback)
            self.assertIn(f"knowledge-{role}", fallback)


if __name__ == "__main__":
    unittest.main()
