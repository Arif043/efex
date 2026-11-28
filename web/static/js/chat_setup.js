// The chat of the workspace. The chat itself comes from the kit (agentkit/web, served below kit/);
// here stands what is the workspace's own: its look as design tokens and its words. Its agent stands
// one level above the apps: a task it hands on is shown as such.
import { Chat } from "../kit/chat.js";
import { t } from "./dom.js";
import { host } from "./host.js";

const TOKENS = { panel: "var(--sheet)", sunk: "color-mix(in srgb, var(--ink) 7%, transparent)", ink: "var(--ink)", muted: "var(--soft)",
  line: "var(--rule)", accent: "var(--lead)", accentSoft: "color-mix(in srgb, var(--lead) 35%, transparent)", fill: "var(--lead)",
  fillInk: "var(--lead-ink)", warnSoft: "var(--warn-soft)", bad: "var(--warn)", badSoft: "var(--warn-soft)", material: "var(--sheet)",
  radius: "8px", round: "8px" };
// "… aios.py --root … ask crm "task"" in a step of the agent: the app and the task.
const HANDED = /\bask\s+([a-z][a-z0-9-]*)\s+["']?(.*?)["']?$/s;

function worded(step) {
  const handed = step.match(HANDED);
  return handed ? `→ ${handed[1]}: ${handed[2]}` : step;
}

// done: called after every answer, so the page can look again at what is open.
export function workspaceChat(target, done) {
  return new Chat(target, { base: host.base, token: host.token, tokens: TOKENS, tool: worded, onDone: done,
    welcome: { title: t("What should happen?"), text: t("The agent of this workspace knows every app and hands the work to them.") },
    placeholder: t("Message, e.g. a task for one of the apps") });
}
