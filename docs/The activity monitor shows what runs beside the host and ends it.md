# The activity monitor shows what runs beside the host and ends it

> What the apps of a host keep running, their workers and the agents at work for them, stands in one list with processor and memory, and an administrator stops, starts or ends each line there.

Part of: [[The host]]

## What is listed

A skill is called for one request and ends; three things outlive a request, and only the host knows of them:

- **A worker**, each command an app names under `workers` in its contract, as a line of its own with its name: running, ended by itself (with its exit code) or stopped by a person.
- **An agent's process**: of a chat in an app's page, of the workspace's agent, of a helper that works for another agent, of a run an app ordered. It answers, or it waits for the next message; one that waits ends by itself after 15 minutes, and its conversation is kept.
- **Runs that wait**: an app's orders that have not begun, as a count.

The host itself stands first. An app that keeps nothing running is left out.

## What is measured

Each line is counted with every process it started, as one: an agent's command line starts tools and servers of its own. The processor is the time all of them worked between two looks, in percent of one core, so two busy cores read 200 %; the memory is what they hold. The host reads `ps` on macOS and `/proc` on Linux and nothing else, so no library comes in for it. The first look measures a third of a second of its own; looks within a second share one measure. Where neither can be read, the list stands without figures.

## What an administrator does

| On | Press | What happens |
|---|---|---|
| a worker that runs | Stop | it is ended and stays stopped until it is started or the host starts again |
| a worker that runs | Restart | it is ended and started anew |
| a worker that ended or was stopped | Start again | it is started |
| an agent that waits | End | its process ends, the conversation is kept and goes on with the next message |
| an agent that answers | End | the answer stops where it is |
| the run an app ordered | End | the run stops and the app is told it failed, never that it was done |

Each of them is noted in the record with the name of who did it. The host itself is not ended from its own page.

## Where it is asked

`GET /processes` lists, `POST /processes/stop` and `POST /processes/start` act, with `{app, kind, name, chat, helper}` naming the line: a worker by the name its app gives it, an agent by its chat and the helper it is. They stand above every app, like the accounts, so no app can be named `processes`. Only an administrator is answered; an agent's token never is.

In efex this is the tile "Activity Monitor" ("Systemanzeige"), for administrators: four figures above (processor, memory, processes, how long the host runs), then a table that sorts by any column and looks again every three seconds while it is open. A second view, "Usage", shows the tokens the agents used ([[What the agents used up is counted, and automations get a limit a day]]).

## See also

- [[The host notes what nobody else sees in the record]] — where a stop is noted
- [[An app orders runs for its own agents through onTick]] — the runs that wait and the one at work
- [[The lifecycle tells an app when it comes into a host and when it leaves]] — when a worker starts and ends by itself
- [[Things side by side stand in a table]] — the table of the page
- [[The first account is an administrator and the last one stays]] — who an administrator is

Source: host/processes.py, host/asgi_processes.py, host/workers.py, host/orders.py, host/agents/chat.py, host/agents/live.py; web/static/js/monitor.js, monitor-figures.js, processes.js; tests/test_processes.py
