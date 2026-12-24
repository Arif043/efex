// What runs in the background of the demo, made up from the apps of the café: the agent of the workspace, which
// waits for the next message, and for the apps a service that listens and an agent at work; the first app keeps
// two services, each under a name of its own. Nothing runs: the
// figures move a little from look to look, as those of real processes do, and what a person stops or starts stays so
// until the page is opened again. It answers as the host does at /processes (host/processes.py).
const MB = 1024 * 1024;
const HOUR = 3600;

// A figure that moves a little around its middle, by the look it is asked at.
const moving = (middle, sway, look, shift = 0) => Math.max(0, middle + sway * Math.sin(look * 0.9 + shift));

export class DemoProcesses {
  // apps: the apps of the café, as the workspace lists them ({ name, title }).
  constructor(apps, now = () => Date.now() / 1000) {
    const began = now() - 26 * HOUR;
    this.now = now;
    this.looks = 0;
    this.host = { pid: 4711, began };
    const agent = (more) => ({ kind: "agent", agent: "claude", label: "Claude Code", model: "", helper: "", run: "", ...more });
    this.apps = [{ prefix: "", name: "efex", title: "Workspace", waiting: 0,
      processes: [agent({ state: "idle", chat: "c-plan", pid: 5120, began: now() - 240, cpu: 0.4, memory: 212 * MB, processes: 3 })] }];
    apps.forEach((app, at) => {
      const worker = { kind: "worker", name: "listen", state: "running", command: "listen", pid: 4730 + at * 11, began: began + 2, cpu: 0.3, memory: (38 + at * 9) * MB, processes: 1 };
      const busy = agent({ agent: "codex", label: "Codex", state: "answering", chat: "order-7", run: "7", pid: 5200 + at * 13, began: now() - 95, cpu: 31, memory: 264 * MB, processes: 4 });
      const second = { ...worker, name: "reminders", command: "remind --every=60", pid: worker.pid + 3, cpu: 0.1, memory: 31 * MB };
      this.apps.push({ prefix: `apps/${app.name}`, name: app.name, title: app.title, waiting: at === 0 ? 1 : 0,
        processes: at === 0 ? [worker, second, busy] : [worker] });
    });
  }

  listed() {
    const look = this.looks += 1;
    const swayed = (one, at) => (one.pid ? { ...one, cpu: Math.round(moving(one.cpu, one.cpu * 0.35, look, at) * 10) / 10, memory: Math.round(moving(one.memory, 3 * MB, look, at)) } : one);
    const apps = this.apps.map((app) => ({ ...app, processes: app.processes.map(swayed) })).filter((app) => app.processes.length || app.waiting);
    const running = apps.flatMap((app) => app.processes).filter((one) => one.pid);
    const own = { cpu: Math.round(moving(1.2, 0.5, look) * 10) / 10, memory: 96 * MB, processes: 1 };
    const all = { cpu: Math.round((own.cpu + running.reduce((sum, one) => sum + one.cpu, 0)) * 10) / 10,
      memory: own.memory + running.reduce((sum, one) => sum + one.memory, 0), processes: 1 + running.reduce((sum, one) => sum + one.processes, 0) };
    return { measured: true, cores: 8, host: { ...this.host, ...own, all }, apps };
  }

  // A worker is found by its name, the only one of an app also without; an agent by its chat and the helper it is.
  found({ app = "", kind = "worker", name = "", chat = "", helper = "" }) {
    const held = this.apps.find((one) => one.prefix === app);
    if (!held) throw new Error("No such app");
    const workers = held.processes.filter((one) => one.kind === "worker");
    if (kind === "worker") return [held, workers.find((one) => one.name === name) || (!name && workers.length === 1 ? workers[0] : undefined)];
    return [held, held.processes.find((one) => one.kind === kind && (one.chat || "") === chat && (one.helper || "") === helper)];
  }

  // A service that is stopped stays listed, to be started again; an agent that is ended is gone.
  stop(named) {
    const [held, one] = this.found(named);
    if (!one || !one.pid) return { stopped: false };
    if (one.kind === "worker") Object.assign(one, { state: "stopped", pid: undefined, cpu: undefined, memory: undefined, processes: undefined });
    else held.processes = held.processes.filter((other) => other !== one);
    return { stopped: true };
  }

  start(named) {
    const [, one] = this.found({ ...named, kind: "worker" });
    if (!one) throw new Error("This app keeps nothing running");
    Object.assign(one, { state: "running", pid: 6000 + this.looks, began: this.now(), cpu: 0.3, memory: 36 * MB, processes: 1 });
    return { started: true };
  }
}
