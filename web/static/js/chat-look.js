// How the chat with the workspace's agent looks and words what the agent did.
// The chat takes its look from the variables of the workspace, so it follows light and dark with it.
export const TOKENS = { panel: "var(--panel)", sunk: "var(--sunk)", ink: "var(--ink)", muted: "var(--muted)", line: "var(--line)",
  accent: "var(--accent)", accentSoft: "var(--accent-soft)", fill: "var(--fill)", fillInk: "var(--accent-ink)",
  warnSoft: "var(--warn-soft)", bad: "var(--bad)", badSoft: "var(--bad-soft)", material: "var(--material)", shadow: "var(--shadow)", radius: "var(--radius)" };
// "… efex.py --root … ask shop "task"" in a step of the agent: the app and the task it was handed.
const HANDED = /\bask\s+([a-z][a-z0-9-]*)\s+["']?(.*?)["']?$/s;
export const worded = (step) => { const handed = step.match(HANDED); return handed ? `→ ${handed[1]}: ${handed[2]}` : step; };
