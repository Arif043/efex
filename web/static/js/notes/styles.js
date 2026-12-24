// The app's own look: the knowledge graph people know from Obsidian, built from the materials of iOS.
// Grouped lists, a segmented control, a large title; one violet for links, selection and the note in
// focus. It follows the system's light and dark. Controls stand in the system sans, what is read in the
// system serif. It lives in the shadow root of <notes-app>, so it never meets the styles of a page that holds it.
import { css } from "../../kit/vendor/lit.js";

export const styles = css`
:host { display: block; height: 100%; container-type: size; }  /* the app measures the place it is given, not the window */
/* The look is the design system's (ui/tokens.js). The context app's own: its violet, the serif a note is
   read in (asked for by its owner), and the colours of the graph. Its older names stand on the system's. */
.wissen {
  --ui-accent: light-dark(#6b4ee6, #8b6cef); --ui-fill: #6b4ee6;
  --bg: var(--ui-group); --side: var(--ui-ground); --group: var(--ui-group); --sep: var(--ui-line); --field: var(--ui-control);
  --ink: var(--ui-ink); --text: light-dark(#2c2c30, #dcdce2); --muted: var(--ui-muted); --accent: var(--ui-accent); --on-accent: var(--ui-on-accent);
  --link: light-dark(#5a3fd0, #a88bff); --accent-soft: color-mix(in srgb, var(--ui-accent) 16%, transparent); --bad: var(--ui-bad);
  --graph: light-dark(#f7f7fa, #19191c); --node: light-dark(#8a8a92, #8e8e96); --line: light-dark(#a4a4b0, #4a4a52);
  --sans: var(--ui-font); --serif: ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif;
  height: 100%; display: grid; grid-template-columns: 300px minmax(0, 1fr) minmax(300px, 380px); position: relative; overflow: hidden;
  background: var(--bg); color: var(--ink); caret-color: var(--accent);
  font: var(--ui-size)/1.4 var(--sans); -webkit-font-smoothing: antialiased;
}
.wissen *, .wissen *::before { box-sizing: border-box; }
/* The surface of an app: a drag marks nothing. What a note says stays text. */
.wissen { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.wissen :is(textarea, .reading, code) { user-select: text; -webkit-user-select: text; }
.wissen ::selection { background: var(--accent-soft); }
.wissen svg.icon { pointer-events: none; }
.wissen h1, .wissen h2, .wissen h3, .wissen p, .wissen ul, .wissen ol { margin: 0; }
.wissen ul { list-style: none; padding: 0; }
.wissen small { font-size: 0.8rem; color: var(--muted); }
svg.icon { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }
.wissen input::placeholder, .wissen textarea::placeholder { color: var(--muted); opacity: 1; }
.welcome { grid-column: 1 / -1; margin: auto; gap: 14px; }
.toast { position: absolute; left: 50%; bottom: 20px; translate: -50% 0; max-width: min(520px, calc(100% - 32px)); z-index: 3;
  background: var(--ui-group); box-shadow: 0 10px 30px rgb(0 0 0 / 0.25), 0 0 0 1px var(--ui-bad); }

.dot { width: 9px; height: 9px; border-radius: 50%; background: var(--node); flex-shrink: 0; }
.dot.alone { background: transparent; box-shadow: inset 0 0 0 1.5px var(--node); }
/* On the row that is open the dot is written in the colour of its words. */
ui-row[current] .dot { background: var(--ui-on-accent); }
ui-row[current] .dot.alone { background: transparent; box-shadow: inset 0 0 0 1.5px var(--ui-on-accent); }
span[slot="lead"] { display: flex; color: var(--link); }

/* All notes at the side. */
.side { display: flex; flex-direction: column; min-height: 0; background: var(--side); box-shadow: inset -1px 0 0 var(--sep); padding: 14px 12px 0; }
.side > header { display: flex; align-items: center; justify-content: space-between; padding: 4px 4px 10px 8px; }
.side h1 { font-size: 1.75rem; font-weight: 700; letter-spacing: -0.02em; }
.adding { display: grid; gap: 8px; padding-bottom: 12px; }
.adding div { display: flex; justify-content: flex-end; gap: 6px; }
.side .search { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; }
.search ui-input { flex: 1; min-width: 0; }
.scroll ui-group + ui-group { margin-top: 16px; }
.paths { overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; color: var(--muted); }
.adding ui-input, .adding ui-select { display: flex; }
.scroll { overflow-y: auto; flex: 1; padding-bottom: 16px; }

/* One note in the middle. */
.main { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.main.wide { grid-column: 2 / -1; }
.bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; padding: 12px 16px; }
.bar > :last-child { justify-self: end; }
.back { visibility: hidden; text-decoration: none; }
.state.unsaved, .state.saving { color: var(--link); }
.page { flex: 1; min-height: 0; overflow-y: auto; }
.sheet { width: min(100% - 48px, 640px); margin: 18px auto 64px; }
.reading { font: 1.125rem/1.7 var(--serif); color: var(--text); display: grid; gap: 0.9em; align-content: start; }
.reading h1 { font-size: 2.3rem; line-height: 1.14; letter-spacing: -0.015em; color: var(--ink); text-wrap: balance; margin-bottom: 0.1em; }
.reading h2 { font-size: 1.4rem; line-height: 1.25; color: var(--ink); margin-top: 0.9em; }
.reading h3 { font-size: 1.12rem; color: var(--ink); margin-top: 0.6em; }
.reading ul, .reading ol { padding-left: 1.3em; display: grid; gap: 0.35em; }
.reading ul { list-style: disc; }
.reading blockquote { margin: 0; padding-left: 16px; box-shadow: inset 3px 0 0 var(--accent); color: var(--muted); font-style: italic; font-size: 1.1em; display: grid; gap: 0.4em; }
.reading code, .reading pre { font: 0.84em/1.5 ui-monospace, "SF Mono", Menlo, monospace; background: var(--field); border-radius: 6px; padding: 1px 5px; }
.reading pre { margin: 0; padding: 12px 14px; overflow-x: auto; white-space: pre; }
/* A link is a line: solid where the note exists, dashed where it is still to be written. */
.reading a { cursor: pointer; color: var(--link); text-decoration: underline solid 1px; text-underline-offset: 3px; text-decoration-color: color-mix(in srgb, var(--link) 50%, transparent); }
.reading a.unwritten { color: var(--muted); text-decoration: underline dashed 1px; text-decoration-color: currentColor; }
.writing { display: flex; flex-direction: column; min-height: calc(100% - 82px); }
/* The title wraps like the heading of the page it becomes; a line break ends it. */
.wissen textarea.title { field-sizing: content; resize: none; width: 100%; flex: none; min-height: 0; border: 0; color: inherit; overflow: hidden; font: 700 2.1rem/1.15 var(--serif); letter-spacing: -0.015em; background: transparent; padding: 4px 0; border-radius: 6px; }
.wissen .writing textarea.text { flex: 1; min-height: 50cqh; resize: none; border: 0; background: transparent; padding: 14px 0; outline: none; font: 1rem/1.7 var(--sans); color: var(--text); }
/* Behind the text, in the same type, the links to other notes are marked (ui/links.js). */
.wissen .writing .ui-linked.text { flex: 1; }
.wissen .writing .ui-links { padding: 14px 0; font: 1rem/1.7 var(--sans); }
.offers { position: sticky; bottom: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 12px; background: var(--group); box-shadow: 0 6px 22px rgb(0 0 0 / 0.2), 0 0 0 1px var(--sep); }

/* Beside the note: its neighbourhood as a graph, then what is linked with it. */
.beside { background: var(--side); box-shadow: inset 1px 0 0 var(--sep); overflow-y: auto; padding: 14px 14px 24px; display: grid; gap: 20px; align-content: start; }
.around notes-graph { height: 320px; }
.beside .away { justify-self: start; }

/* The graph of everything. */
.field { flex: 1; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); position: relative; background: var(--graph); box-shadow: inset 0 1px 0 var(--sep); }
.over { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 14px; }
.over .find { width: min(100%, 260px); }
.over small { margin-left: auto; font-variant-numeric: tabular-nums; }
.hint { position: absolute; left: 14px; bottom: 12px; font-size: 0.8rem; color: var(--muted); pointer-events: none; }

/* The columns at the sides give way before the page that is read. */
@container (max-width: 1340px) { .wissen { grid-template-columns: 260px minmax(0, 1fr) 300px; } }
@container (max-width: 1160px) {
  .wissen { grid-template-columns: 280px minmax(0, 1fr); }
  .main { grid-column: 2; }
  .beside { grid-column: 2; box-shadow: inset 0 1px 0 var(--sep); overflow: visible; }
  .wissen.at-note { overflow-y: auto; grid-auto-rows: min-content; }
  .at-note .side { position: sticky; top: 0; height: 100cqh; grid-row: 1 / span 2; }
  .page { overflow: visible; }
  .field { min-height: 70cqh; }
}
@container (max-width: 700px) {
  .wissen { grid-template-columns: minmax(0, 1fr); }
  .at-list .main, .at-list .beside, .at-note .side { display: none; }
  .main, .beside { grid-column: 1; }
  .side { box-shadow: none; }
  .back { visibility: visible; }
  .hint { display: none; }
}
`;
