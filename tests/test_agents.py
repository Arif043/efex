"""The agents: how the adapters start Claude Code and Codex, read their lines and name their models."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of efex: host
import json
import re
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from host.agents import ASK, DONE, ERROR, SESSION, TEXT, TOOL, Agent, AgentError, ClaudeCode, Codex, Event, Model  # noqa: E402

ALLOWED = ("Bash(python3 tool.py *)", "Read")


class TestAdapters(unittest.TestCase):
    def test_claude_code_events(self):
        agent = ClaudeCode(ALLOWED)
        lines = [{"type": "system", "subtype": "init", "session_id": "s1"},
                 {"type": "stream_event", "event": {"type": "content_block_delta",
                                                    "delta": {"type": "text_delta", "text": "Hi"}}},
                 {"type": "assistant", "message": {"content": [
                     {"type": "text", "text": "Hi"}, {"type": "tool_use", "name": "Bash", "input": {"command": "ls"}}]}},
                 {"type": "result", "is_error": False, "result": "Hi"}]
        events = [e for line in lines for e in agent.events(json.dumps(line))]
        self.assertEqual(events, [Event(SESSION, "s1"), Event(TEXT, "Hi"), Event(TOOL, "Bash: ls"), Event(DONE)])

    def test_claude_code_asks_and_takes_the_answer(self):
        agent = ClaudeCode(ALLOWED)
        asked = agent.events(json.dumps({"type": "control_request", "request_id": "r1", "request": {
            "subtype": "can_use_tool", "tool_name": "Bash", "input": {"command": "rm x"}}}))[0]
        self.assertEqual((asked.kind, asked.text, asked.id), (ASK, "Bash: rm x", "r1"))
        yes = json.loads(agent.reply(asked, True))["response"]
        self.assertEqual((yes["request_id"], yes["response"]),
                         ("r1", {"behavior": "allow", "updatedInput": {"command": "rm x"}}))
        self.assertEqual(json.loads(agent.reply(asked, False))["response"]["response"]["behavior"], "deny")

    def test_claude_code_takes_the_answers_to_its_questions(self):
        asks = {"questions": [{"question": "How often?", "header": "Schedule", "multiSelect": False,
                               "options": [{"label": "Daily", "description": "Every morning"}, {"label": "Weekly", "description": "On Monday"}]}]}
        asked = ClaudeCode(ALLOWED).events(json.dumps({"type": "control_request", "request_id": "r2", "request": {
            "subtype": "can_use_tool", "tool_name": "AskUserQuestion", "input": asks}}))[0]
        self.assertEqual(json.loads(asked.detail), asks)  # the page reads the questions from it
        yes = json.loads(ClaudeCode(ALLOWED).reply(asked, True, {"How often?": "Weekly"}))["response"]["response"]
        self.assertEqual(yes, {"behavior": "allow", "updatedInput": {**asks, "answers": {"How often?": "Weekly"}}})

    def test_codex_events(self):
        agent = Codex()
        lines = [{"type": "thread.started", "thread_id": "t1"},
                 {"type": "item.started", "item": {"type": "command_execution", "command": "ls"}},
                 {"type": "item.completed", "item": {"type": "agent_message", "text": "Two."}},
                 {"type": "turn.failed", "error": {"message": "limit"}}, {"type": "turn.completed"}]
        events = [e for line in lines for e in agent.events(json.dumps(line))]
        self.assertEqual(events, [Event(SESSION, "t1"), Event(TOOL, "Shell: ls"), Event(TEXT, "Two.\n\n"),
                                  Event(ERROR, "limit"), Event(DONE)])

    def test_commands_continue_a_session(self):
        self.assertEqual(ClaudeCode(ALLOWED).command("s1", "")[-5:-3], ["--resume", "s1"])
        self.assertNotIn("--resume", ClaudeCode(ALLOWED).command("", ""))
        self.assertEqual(ClaudeCode(ALLOWED).command("", "")[-3:], ["--allowedTools", *ALLOWED])
        self.assertNotIn("--allowedTools", ClaudeCode().command("", ""))

    def test_an_agent_that_is_only_asked_something_is_started_without_its_tools(self):
        asked = ClaudeCode(ALLOWED).speaking("haiku")
        self.assertEqual((asked[-5:], "--allowedTools" in asked), (["--tools", "", "--no-session-persistence", "--model", "haiku"], False))

    def test_codex_answers_a_question_beside_the_conversations_with_its_newest_luna_and_changes_nothing(self):
        codex = Codex(models=(Model("", "Default"), Model("gpt-6.2-sol", "Sol"), Model("gpt-6-luna", "Luna"), Model("gpt-5.6-luna", "Luna")))
        self.assertEqual((codex.quick, Codex(models=(Model("", "Default"),)).quick), ("gpt-6-luna", ""))
        asked = codex.speaking(codex.quick)
        self.assertEqual((asked[1], asked[-3:], 'sandbox_mode="read-only"' in asked, "--ephemeral" in asked), ("exec", ["-m", "gpt-6-luna", "-"], True, True))

    def test_codex_is_told_its_subagents_for_this_start_only(self):
        roles = {"note_worker": {"description": 'Writes "one" note.', "file": "/skill/agents/note_worker.toml"}}
        command = Codex(models=(Model("", "Default"),), subagents=roles).command("", "")
        self.assertIn('agents.note_worker.config_file="/skill/agents/note_worker.toml"', command)
        self.assertIn('agents.note_worker.description="Writes \\"one\\" note."', command)
        self.assertNotIn("agents.", " ".join(Codex(models=(Model("", "Default"),)).command("", "")))

    def test_codex_is_told_where_its_instructions_begin_and_where_else_it_may_write(self):
        plain = " ".join(Codex(models=(Model("", "Default"),)).command("", ""))
        self.assertNotIn("project_root_markers", plain + "writable_roots")
        command = Codex(models=(Model("", "Default"),), root_markers=("efex.json",), writable=("/work space",)).command("", "")
        self.assertIn('project_root_markers=["efex.json"]', command)
        self.assertIn('sandbox_workspace_write.writable_roots=["/work space"]', command)

    def test_claude_code_is_told_the_subagents_it_may_hand_work_to(self):
        helper = {"worker": {"description": "Does one task.", "prompt": "Do it."}}
        command = ClaudeCode(subagents=helper).command("", "")
        self.assertEqual(json.loads(command[command.index("--agents") + 1]), helper)
        self.assertNotIn("--agents", ClaudeCode().command("", ""))
        codex = Codex(models=(Model("", "Default"),)).command("t1", "")
        self.assertEqual(codex[1:3] + codex[-2:], ["exec", "resume", "t1", "-"])
        self.assertEqual(ClaudeCode(ALLOWED).events("not json"), [])


class TestContract(unittest.TestCase):
    def test_both_adapters_fulfil_the_same_contract(self):
        for agent in (ClaudeCode(ALLOWED), Codex(models=(Model("", "Default"),))):
            self.assertIsInstance(agent, Agent)
            self.assertEqual(set(agent.describe()), {"name", "label", "logo", "available", "keeps_running", "asks", "models"})
            self.assertEqual(agent.describe()["models"][0], {"id": "", "label": "Default"})

    def test_an_agent_without_the_whole_contract_cannot_exist(self):
        class Half(Agent):
            name, label = "half", "Half"

            def models(self):
                return ()

        with self.assertRaises(TypeError):
            Half("half")

    def test_an_agent_is_available_when_its_program_is_on_the_path(self):
        self.assertTrue(Codex(binary=Path(sys.executable).name, models=()).available())
        self.assertFalse(ClaudeCode(binary="no-such-program-here").available())

    def test_an_agent_that_does_not_ask_refuses_an_answer(self):
        with self.assertRaises(AgentError):
            Codex(models=()).reply(Event(ASK, "x", "r1", "{}"), True)


class TestModels(unittest.TestCase):
    def test_chosen_model_reaches_the_command_line(self):
        self.assertEqual(ClaudeCode().command("", "sonnet")[-2:], ["--model", "sonnet"])
        self.assertNotIn("--model", ClaudeCode().command("", ""))
        codex = Codex(models=(Model("", "Default"), Model("gpt-x", "GPT X")))
        self.assertEqual(codex.command("", "gpt-x")[-3:], ["-m", "gpt-x", "-"])
        self.assertEqual(codex.command("t1", "gpt-x")[-4:], ["-m", "gpt-x", "t1", "-"])

    def test_unknown_model_never_reaches_the_command_line(self):
        for agent in (ClaudeCode(), Codex(models=(Model("", "Default"),))):
            with self.assertRaises(AgentError):
                agent.command("", "--dangerously-skip-permissions")

    def test_codex_reads_its_own_catalog_once(self):
        catalog = json.dumps({"models": [{"slug": "gpt-a", "display_name": "GPT A", "visibility": "list"},
                                         {"slug": "hidden", "display_name": "Hidden", "visibility": "hide"}]})
        done = mock.Mock(stdout=catalog)
        with mock.patch("host.agents.codex.subprocess.run", return_value=done) as run:
            agent = Codex()
            self.assertEqual([m.id for m in agent.models()], ["", "gpt-a"])
            agent.models()
        self.assertEqual(run.call_count, 1)

    def test_codex_without_a_catalog_still_offers_its_default(self):
        with mock.patch("host.agents.codex.subprocess.run", side_effect=OSError):
            self.assertEqual([m.id for m in Codex().models()], [""])


class TestKinds(unittest.TestCase):
    def test_every_kind_makes_of_one_brief_what_it_can(self):
        from host.agents import KINDS, Brief
        brief = Brief("tool --root /w", ("WebSearch",), {"note-worker": {"description": "Writes.", "prompt": "Write."}}, None, True, ("root.json",), ("/w",))
        claude, codex, pi = (" ".join(kind.briefed(brief).command("", "")) for kind in KINDS)
        self.assertIn("--allowedTools Bash(tool --root /w *) Read Glob Grep WebSearch Agent(note-worker)", claude)
        self.assertIn('project_root_markers=["root.json"]', codex)
        self.assertIn('writable_roots=["/w"]', codex)
        self.assertEqual({kind.instructions for kind in KINDS}, {"AGENTS.md", "CLAUDE.md"})
        self.assertEqual(pi, "pi --print --mode json --no-approve")  # it cannot be told what it may not do

    def test_pi_events(self):
        from host.agents import DONE, LIMIT, SESSION, TEXT, TOOL, Pi
        pi = Pi(models=(Model("", "Default"), Model("minimax/MiniMax-M3", "MiniMax-M3")))
        said = lambda record: [(event.kind, event.text) for event in pi.events(json.dumps(record))]  # noqa: E731
        self.assertEqual(said({"type": "session", "version": 3, "id": "s-1"}), [(SESSION, "s-1")])
        self.assertEqual(said({"type": "message_update", "assistantMessageEvent": {"type": "text_delta", "contentIndex": 0, "delta": "Hel"}}), [(TEXT, "Hel")])
        self.assertEqual(said({"type": "message_update", "assistantMessageEvent": {"type": "thinking_delta", "delta": "hm"}}), [])
        self.assertEqual(said({"type": "tool_execution_start", "toolCallId": "c1", "toolName": "bash", "args": {"command": "ls -la"}}), [(TOOL, "Shell: ls -la")])
        self.assertEqual(said({"type": "tool_execution_start", "toolName": "read", "args": {"path": "notes.md"}}), [(TOOL, "Read: notes.md")])
        self.assertEqual(said({"type": "turn_end", "message": {"role": "assistant", "content": [{"type": "text", "text": "Hello"}]}}), [(TEXT, "\n\n")])
        self.assertEqual(said({"type": "turn_end", "message": {"stopReason": "error", "errorMessage": "429 too many requests"}}), [(LIMIT, "429 too many requests")])
        self.assertEqual(said({"type": "agent_settled", "aborted": False}), [(DONE, "")])
        self.assertEqual(pi.command("s-1", "minimax/MiniMax-M3"), ["pi", "--print", "--mode", "json", "--no-approve", "--session", "s-1", "--model", "minimax/MiniMax-M3"])

    def test_pi_reads_its_models_from_its_own_list(self):
        from host.agents import Pi
        table = "provider  model       context  max-out  thinking  images\nminimax   MiniMax-M3  128K     16.4K    no        no\n"
        with mock.patch("subprocess.run", return_value=SimpleNamespace(stdout=table)):
            self.assertEqual([(model.id, model.label) for model in Pi().models()], [("", "Default"), ("minimax/MiniMax-M3", "MiniMax-M3")])

    def test_an_agent_that_keeps_to_no_brief_takes_no_turn_when_the_choice_is_open(self):
        from host.agents import Pi, RoundRobin
        pi, other = Pi(binary="python3"), Codex(binary="python3")
        self.assertEqual([RoundRobin().pick([pi, other]).name, RoundRobin().pick([pi])], ["codex", None])

    def test_nobody_outside_the_agents_names_a_kind(self):
        home = Path(__file__).resolve().parent.parent
        files = [*home.glob("host/*.py"), *home.glob("lib/*.py"), *home.glob("scripts/*.py")]
        naming = [file.name for file in files if re.search(r"\b(ClaudeCode|claude_code|codex_roles)\b|\b(Codex|Pi)\(", file.read_text(encoding="utf-8"))]
        self.assertEqual(naming, [])


if __name__ == "__main__":
    unittest.main()
