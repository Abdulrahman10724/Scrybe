# Scrybe performance scripts

Repeatable measurements used for `BASELINE.md` (before) and `RESULTS.md`
(after). Each script writes JSON into `results/` and `report.mjs` renders
the markdown tables.

## Setup

```bash
cd perf
npm install
cd ../Ligma_backend && npm install        # mongodb, mongodb-memory-server
cd ../Ligma_frontend/Frontend && npm install
```

- A local **Redis** on `redis://127.0.0.1:6379` (`docker compose up redis`,
  or any Redis 7+). Set `REDIS_URL` to use another one, or `PERF_REDIS=0`
  to run the backend without Redis.
- **Chrome** for `lighthouse.mjs` and `canvas-fps.mjs` (`CHROME_PATH` if it
  is not found automatically).
- On Windows with a very long checkout path, point mongodb-memory-server at
  a copy of the mongod binary in a short path: `MONGOMS_SYSTEM_BINARY`.

## Scripts

| Script | Measures |
| --- | --- |
| `node bundle-report.mjs --json results/<p>-bundle.json` | Every JS chunk (raw + gzip) and the initial JS per route, from a Vite manifest build. |
| `node lighthouse.mjs --json results/<p>-lighthouse.json` | Lighthouse mobile scores for `/` and `/login` on `vite preview`. |
| `node rest-bench.mjs --json results/<p>-rest.json` | autocannon p50/p95/p99, req/s, response size and MongoDB commands per request for list nodes / tasks / events / workspaces. |
| `node socket-bench.mjs --json results/<p>-socket.json` | 20 socket.io clients × (drag + cursor) at 30 Hz for 30 s: relay latency, delivery, server CPU, MongoDB commands/s by type. |
| `node canvas-fps.mjs --json results/<p>-fps.json` | Canvas FPS with 500 nodes in Chrome while zooming, panning and dragging a node. |
| `node fetch-count.mjs --json results/<p>-fetches.json [--frontend <dir>]` | API requests per page while clicking login → dashboard → workspace → canvas → tasks → chat → members → history → canvas on a production build. `--frontend` measures another checkout (the baseline used a `git worktree` of `main` with this checkout's `node_modules` linked in). |
| `node report.mjs --prefix <p>` / `--compare` | Markdown table for one run / before-after table. |

`<p>` is `baseline` or `after`. All servers are started by the scripts
(in-memory MongoDB replica set, seeded with 1 workspace, 500 nodes,
300 tasks, 5,000 events, 10 members) and stopped at the end.

Frontend bundle visualisation: `ANALYZE=1 npm run build` in
`Ligma_frontend/Frontend` writes `dist/stats.html`.
