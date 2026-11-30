// How the parts of a note look where it is read: lists inside lists, tasks, tables, callouts, embedded
// notes, footnotes, tags. The page itself (measure, faces, headings one to three) is in styles.js.
import { css } from "../../kit/vendor/lit.js";

export const reading = css`
.reading :is(h4, h5, h6) { margin: 0.5em 0 0; font-size: 1rem; color: var(--ink); }
.reading h5, .reading h6 { font-family: var(--sans); font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); }
.reading li > :is(ul, ol) { margin-top: 0.35em; }
.reading ol { list-style: decimal; }
.reading li.task { list-style: none; margin-left: -1.3em; display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 0.55em; align-items: baseline; }
.reading li.task > :is(ul, ol) { grid-column: 2; }
.reading li.task input { width: 1em; height: 1em; margin: 0; translate: 0 0.12em; }
.reading s { color: var(--muted); }
.reading mark { background: var(--accent-soft); color: inherit; border-radius: 3px; padding: 0 2px; }
.reading hr { width: 100%; height: 1px; margin: 0.6em 0; border: 0; background: var(--sep); }
.reading img { max-width: 100%; border-radius: 8px; }
.reading a > svg.icon { width: 0.9em; height: 0.9em; margin-right: 0.3em; translate: 0 0.1em; }
/* Code is the one place with colours of its own: a hue for each kind of piece, so a line is read at a glance.
   Keywords keep the violet of the app; comments step back. */
.reading pre { --string: light-dark(#2c6e4f, #8fcaa6); --value: light-dark(#b0500b, #f0a868); --call: light-dark(#1c5cb8, #84b4f5); --type: light-dark(#0d7068, #5fcfc4); --key: light-dark(#a23068, #f08fb8); }
.reading pre .keyword { color: var(--link); font-weight: 600; }
.reading pre .string { color: var(--string); }
.reading pre :is(.number, .constant) { color: var(--value); }
.reading pre .call { color: var(--call); }
.reading pre .type { color: var(--type); }
.reading pre :is(.name, .meta) { color: var(--key); }
.reading pre .comment { color: var(--muted); font-style: italic; }
.reading pre[data-lang]::before { content: attr(data-lang); display: block; margin-bottom: 6px; font: 0.72rem var(--sans); text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }

/* A table is read across: figures in the sans, hairlines between the rows, and it scrolls by itself where it is too wide. */
.table { overflow-x: auto; border-radius: 10px; box-shadow: inset 0 0 0 1px var(--sep); }
.reading table { width: 100%; border-collapse: collapse; font: 0.92rem/1.45 var(--sans); font-variant-numeric: tabular-nums; }
.reading th, .reading td { padding: 8px 12px; text-align: left; vertical-align: top; }
.reading th { font-weight: 600; color: var(--ink); background: var(--field); white-space: nowrap; }
.reading tr + tr td { box-shadow: inset 0 1px 0 var(--sep); }
.reading :is(th, td).center { text-align: center; }
.reading :is(th, td).right { text-align: right; }

/* A callout is a quiet field with its kind in words; a warning alone has its colour. */
.callout { display: grid; gap: 0.5em; padding: 12px 16px; border-radius: 12px; background: var(--field); font-size: 0.95em; }
.callout .kind { font: 600 0.8rem/1.3 var(--sans); text-transform: uppercase; letter-spacing: 0.04em; color: var(--link); }
.callout.grave .kind { color: var(--bad); }

/* Another note shown inside this one: its title leads to it. */
.embed { display: grid; gap: 0.6em; padding: 12px 16px 14px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--sep); font-size: 0.95em; }
.reading .embed .from { display: flex; align-items: center; justify-content: space-between; gap: 8px; font: 600 0.9rem/1.3 var(--sans); text-decoration: none; }
.embed .from svg.icon { width: 15px; height: 15px; margin: 0; color: var(--muted); }

.reading sup { line-height: 0; }
.reading .footref { font: 600 0.72em var(--sans); padding: 0 2px; text-decoration: none; }
.footnotes { margin-top: 1em; padding-top: 0.9em; box-shadow: inset 0 1px 0 var(--sep); font-size: 0.88em; color: var(--muted); }
.footnotes li:target, .footnotes li:focus { color: var(--text); outline: none; }
.reading .tag { font: 0.82em var(--sans); padding: 1px 8px; border-radius: 10px; background: var(--accent-soft); text-decoration: none; white-space: nowrap; }
`;
