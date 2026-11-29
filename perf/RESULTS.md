# Performance results

Before = `main` at `387c9bc` ([BASELINE.md](BASELINE.md)). After = branch
`perf/performance-and-scaling`. Same machine, same scripts, same seed
(1 workspace, 500 nodes, 300 tasks, 5,000 events, 10 members + owner); see
BASELINE.md for the environment and method. Raw numbers:
`results/baseline-*.json` and `results/after-*.json`; the table is
`node report.mjs --compare`.

Run-to-run noise on this laptop (i3-5020U) is about ±15% for REST and up to
±30% for canvas FPS. The REST "after" column is the median of three runs per
metric (all three runs are in `results/after-rest.json`, `runs[]`); the
baseline is a single run.

## Before / after

| Metric | Before | After |
| --- | ---: | ---: |
| **Frontend bundle** | | |
| Initial JS `/` (gzip KB) | 486.2 | **178.8** |
| Initial JS `/login` (gzip KB) | 486.2 | **154.9** |
| Initial JS `/dashboard` (gzip KB) | 486.2 | 285.5 |
| Initial JS `/workspace/:id/canvas` (gzip KB) | 486.2 | 397.9 |
| Largest chunk (raw KB) | 1663.4 | 299.3 |
| JS chunks | 1 | 90 |
| Total JS, all routes (gzip KB) | 486.2 | 543.8 |
| **Lighthouse (mobile)** | | |
| `/` performance | 41 | **58** |
| `/` LCP (ms) | 5624 | 4492 |
| `/` TBT (ms) | 1772 | 1014 |
| `/login` performance | 74 | **86** |
| `/login` LCP (ms) | 4132 | 3062 |
| `/login` TBT (ms) | 192 | 259 |
| **REST, 20 connections** (p50 / p95 / p99 ms, req/s) | | |
| list nodes | 712 / 960 / 1232, 26 | 747 / 886 / 974, 26 |
| list nodes response (KB, uncompressed) | 304.9 | 242.9 |
| list tasks | 596 / 821 / 831, 32 | **369 / 809 / 1156, 45** |
| list tasks MongoDB commands / request | 13.73 | **6.24** |
| list tasks response (KB) | 121.2 | 81.2 |
| list events | 367 / 500 / 623, 52 | **236 / 377 / 460, 80** |
| list workspaces | 115 / 168 / 273, 164 | 114 / 184 / 209, 158 |
| **Realtime: 20 clients × (drag + cursor) at 30 Hz, 30 s** | | |
| drag relay p50 / p95 / p99 (ms) | 64,676 / 66,111 / 66,311 | **39 / 115 / 254** |
| cursor relay p50 / p95 / p99 (ms) | 149 / 593 / 1,251 | **37 / 109 / 241** |
| backlog drain after the load stops (s) | 66.4 | **0.3** |
| MongoDB commands / s during the load | 2,114 | **1.5** |
| server CPU (%) | 103 | 81 |
| drag / cursor events delivered (%) | 100 / 100 | 54 / 56 (see below) |
| **Realtime: 10 clients** (after only) | | |
| drag relay p50 / p95 / p99 (ms) | — | 12 / 30 / 55 |
| drag / cursor delivered (%) | — | 97.4 / 97.4 |
| server CPU (%), MongoDB commands / s | — | 48, 0.3 |
| **Canvas, 500 nodes, headless Chrome** (FPS, p95 frame ms) | | |
| zoom (wheel) | 41.5, 49.8 | **60.0, 16.8** |
| pan (drag empty canvas) | 28.6, 50.0 | **47.1, 33.4** |
| drag one node | 24.8, 50.1 | **39.9, 33.4** |
| **API requests, click-through on a production build** | | |
| login → dashboard → workspace → canvas → tasks → chat → members → history → canvas | 29 | **18** |
| open workspace | 5 | 2 |
| canvas (first visit / again) | 5 / 5 | 3 / 2 |
| chat | 5 | 3 |

## Reading the numbers

- **Drag relay: 66 s → 39 ms (p50).** Every `canvas:drag` used to run ~3
  MongoDB queries for the access check, so ~600 drags/s queued behind 2,100
  queries/s. Access is now cached per socket and invalidated across
  instances on role/permission/zone changes and deletions; steady-state
  traffic issues no queries (the 44 `find`s left in the 30 s run are the
  connect/join checks).
- **Delivery under overload is a deliberate trade-off.** Cursor and drag are
  now `volatile`: when this 2-core laptop is saturated (20 clients produce
  ~22,800 outgoing events/s on one process), Socket.IO drops intermediate
  positions instead of buffering them. Before, everything arrived but a
  minute late, which is useless for a cursor. Final positions are not
  lost: a finished drag is saved through the REST API and broadcast as
  `canvas:node-updated`, which is not volatile. At 10
  clients 97% arrive with p95 30 ms. Production with Redis can spread the
  load over several API instances.
- **list tasks** no longer runs `createIndexes` in the request path (indexes
  are created once at startup), halving its MongoDB commands.
- **list nodes** is dominated by serialising ~240 KB of JSON on this CPU, so
  its latency did not improve (p50 is within noise, p95 −8%). The projection
  cut the payload by 20%; browsers additionally get it gzip-compressed (the
  `compression` middleware), which autocannon does not request.
- **Bundle.** The landing page loads 179 KB gzip instead of 486 KB, the
  login page 155 KB. The total across all routes grew slightly (543 KB) because
  of chunk boundaries, but no page loads all of it. The canvas route is the
  heaviest (Konva, the canvas, chat drawer and their vendors).
- **Lighthouse** `/login` TBT moved 192 → 259 ms, which is within run-to-run
  noise for this metric on this machine; LCP improved by 1 s.
- **Canvas FPS** varies between runs (an earlier run of the same build gave
  52 fps for node drag); every gesture is clearly up. Off-screen nodes are no
  longer mounted (49 of 500 at 1440×900).
- **API requests.** The remaining repeats are by design: leaving the canvas
  clears its nodes (they reload on the next visit), and the members page
  always loads a fresh member list.

## Measured in the test suites

- Replay seek on a 50,000-event workspace (snapshot + window): under 1 s,
  asserted by `Ligma_backend/tests/replay-snapshots.test.js` (90–243 ms
  locally).
- Steady-state realtime traffic issues 0 MongoDB commands, asserted by
  `tests/realtime-access-cache.test.js`.
- Query plans (`explain("executionStats")`) for the list queries, each using
  an index: [Ligma_docs/database-indexes.md](../Ligma_docs/database-indexes.md).
