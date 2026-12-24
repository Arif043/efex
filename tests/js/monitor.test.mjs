// What the page "Activity Monitor" shows (web/static/js/monitor-figures.js), worked out of what the host says runs.
// Run: node --test tests/js/
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionsOf, named, rowsOf, totals, waiting } from "../../web/static/js/monitor-figures.js";

const MB = 1024 * 1024;
const worker = (more = {}) => ({ kind: "worker", name: "listen", state: "running", command: "listen", pid: 300, began: 990, cpu: 2, memory: 30 * MB, processes: 2, ...more });
const agent = (more = {}) => ({ kind: "agent", state: "idle", agent: "claude", label: "Claude Code", model: "", chat: "c-1", helper: "", run: "", pid: 500, began: 995, cpu: 40, memory: 200 * MB, processes: 3, ...more });
const shown = (apps = []) => ({ measured: true, cores: 4, apps,
  host: { pid: 1, began: 900, cpu: 2, memory: 80 * MB, processes: 1, all: { cpu: 44, memory: 310 * MB, processes: 6 } } });
const post = (processes, waits = 0) => ({ prefix: "apps/post", name: "post", title: "Post", processes, waiting: waits });

test("every process is a row, the host first, and a row keeps its key from look to look", () => {
  const rows = rowsOf(shown([post([worker(), agent(), agent({ chat: "order-7", helper: "writer" })])]));
  assert.deepEqual(rows.map((row) => row.key), ["host", "apps/post|worker|listen||", "apps/post|agent|||c-1", "apps/post|agent||writer|order-7"]);
  assert.deepEqual([rows[0].kind, rows[0].app, rows[0].cpu, "all" in rows[0]], ["host", null, 2, false]);
  assert.deepEqual(rows[1].app, { prefix: "apps/post", name: "post", title: "Post" });
});

test("everything together is the host with all it started, as a share of the whole processor", () => {
  const sum = totals(shown([post([worker(), worker({ state: "stopped", pid: undefined }), agent()])]));
  assert.deepEqual(sum, { cpu: 44, memory: 310 * MB, processes: 6, background: 2, share: 0.11 });
  assert.equal(totals({ ...shown(), cores: 1, host: { pid: 1, all: { cpu: 250, memory: 0, processes: 1 } } }).share, 1);
  assert.deepEqual(totals({ ...shown(), host: { pid: 1, all: {} } }), { cpu: 0, memory: 0, processes: 0, background: 0, share: 0 });
});

test("a worker that runs is started anew or stopped, one that does not is started, an agent is ended, the host left alone", () => {
  const [host, running, stopped, ended, idle] = rowsOf(shown([post([worker(), worker({ state: "stopped" }), worker({ state: "ended", code: 2 }), agent()])]));
  assert.deepEqual([host, running, stopped, ended, idle].map(actionsOf), [[], ["restart", "stop"], ["start"], ["start"], ["end"]]);
});

test("a row is named to the host by its app and its kind, a worker by its name, an agent by its chat and the subagent it is", () => {
  const [, service, helper] = rowsOf(shown([post([worker(), agent({ chat: "order-7", helper: "writer" })])]));
  assert.deepEqual(named(service), { app: "apps/post", kind: "worker", name: "listen", chat: "", helper: "" });
  assert.deepEqual(named(helper), { app: "apps/post", kind: "agent", name: "", chat: "order-7", helper: "writer" });
});

test("several workers of one app are rows of their own, each under its name", () => {
  const [, listen, sync] = rowsOf(shown([post([worker(), worker({ name: "sync", command: "sync --every=60" })])]));
  assert.deepEqual([listen.key, sync.key], ["apps/post|worker|listen||", "apps/post|worker|sync||"]);
  assert.deepEqual(named(sync), { app: "apps/post", kind: "worker", name: "sync", chat: "", helper: "" });
});

test("the runs that wait are counted by app", () => {
  assert.deepEqual(waiting(shown([post([], 2), { ...post([worker()]), name: "crm", title: "CRM" }])), [{ name: "post", title: "Post", waiting: 2 }]);
});
