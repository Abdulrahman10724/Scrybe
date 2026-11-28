# Performance baseline

Measured on `main` at `387c9bc` (PR #1 merged), **before any change in this branch**.
Raw numbers: `results/baseline-*.json`. Regenerate with the commands in
[README.md](README.md).

## Environment

- Intel Core i3-5020U (2 cores / 4 threads, 2.2 GHz), 8 GB RAM, Windows 10.
  A slow laptop CPU: absolute numbers are high, compare before/after only.
- Node 22.22, MongoDB 7.0.24 (mongodb-memory-server, 1-node replica set),
  Redis 8.12.0 (local, real — used by the Socket.IO adapter).
- Backend runs in a child process with `NODE_ENV=production`; the bench
  process is separate. Every MongoDB command is counted by type with the
  driver's `commandStarted` events.
- Seed: 1 workspace, 500 nodes, 300 tasks, 5,000 events, 10 members + owner.
- REST: autocannon, 20 connections, 10 s per endpoint after a 50-request
  warm-up, as a member. Requests rotate `X-Forwarded-For` so the app's
  per-IP rate limit does not turn the run into a 429 benchmark.
- Realtime: 20 socket.io clients in one workspace, each emitting
  `canvas:drag` (own node) and `workspace:cursor` at 30 Hz for 30 s
  (~1,100 events/s in). Latency is sender-emit to receiver-arrival on the
  same clock, all on localhost. After the load stops the bench waits for
  the backlog to drain (until 2 s idle, max 90 s).
- Canvas FPS: production build in headless Chrome 157 (1440x900), 500
  sticky notes, real CDP input for 4 s per gesture; FPS from
  requestAnimationFrame timestamps.
- Lighthouse 12, mobile preset, against `vite preview` (static frontend
  only, no backend).

Run-to-run noise on this machine is roughly ±15% for REST and up to ±30%
for canvas zoom FPS; differences smaller than that are not significant.

## Results

| Metric | Value |
| --- | ---: |
| Initial JS / (gzip KB) | 486.2 |
| Initial JS / (raw KB) | 1663.4 |
| Initial JS /login (gzip KB) | 486.2 |
| Initial JS /login (raw KB) | 1663.4 |
| Initial JS /dashboard (gzip KB) | 486.2 |
| Initial JS /dashboard (raw KB) | 1663.4 |
| Initial JS /workspace/:id/canvas (gzip KB) | 486.2 |
| Initial JS /workspace/:id/canvas (raw KB) | 1663.4 |
| Total JS (gzip KB) | 486.2 |
| Largest chunk (raw KB) | 1663.4 |
| JS chunks | 1 |
| Lighthouse mobile / performance | 41 |
| Lighthouse / LCP (ms) | 5624 |
| Lighthouse / TBT (ms) | 1772 |
| Lighthouse mobile /login performance | 74 |
| Lighthouse /login LCP (ms) | 4132 |
| Lighthouse /login TBT (ms) | 192 |
| REST list nodes p50 (ms) | 711.6 |
| REST list nodes p95 (ms) | 960.2 |
| REST list nodes p99 (ms) | 1231.6 |
| REST list nodes req/s | 26 |
| REST list nodes response (KB) | 304.9 |
| REST list nodes Mongo commands/request | 6.4 |
| REST list tasks p50 (ms) | 595.5 |
| REST list tasks p95 (ms) | 820.9 |
| REST list tasks p99 (ms) | 831.2 |
| REST list tasks req/s | 32 |
| REST list tasks response (KB) | 121.2 |
| REST list tasks Mongo commands/request | 13.73 |
| REST list events p50 (ms) | 367.1 |
| REST list events p95 (ms) | 499.8 |
| REST list events p99 (ms) | 623.2 |
| REST list events req/s | 52 |
| REST list events response (KB) | 56.9 |
| REST list events Mongo commands/request | 5.19 |
| REST list workspaces p50 (ms) | 115.4 |
| REST list workspaces p95 (ms) | 168.2 |
| REST list workspaces p99 (ms) | 272.8 |
| REST list workspaces req/s | 164 |
| REST list workspaces response (KB) | 1.4 |
| REST list workspaces Mongo commands/request | 4.04 |
| Socket drag relay p50 (ms) | 64675.5 |
| Socket drag relay p95 (ms) | 66111.3 |
| Socket drag relay p99 (ms) | 66310.5 |
| Socket cursor relay p50 (ms) | 148.8 |
| Socket cursor relay p95 (ms) | 593.4 |
| Socket cursor relay p99 (ms) | 1250.6 |
| Socket drag delivered (%) | 100 |
| Socket cursor delivered (%) | 100 |
| Socket backlog drain after load (s) | 66.4 |
| Socket server CPU (%) | 103 |
| Socket MongoDB commands/s | 2114.3 |
| Canvas FPS: zoom (wheel) | 41.5 |
| Canvas p95 frame (ms): zoom (wheel) | 49.8 |
| Canvas FPS: pan (drag empty canvas) | 28.6 |
| Canvas p95 frame (ms): pan (drag empty canvas) | 50 |
| Canvas FPS: drag one node | 24.8 |
| Canvas p95 frame (ms): drag one node | 50.1 |

## What the baseline shows

- **Drag relay does not keep up.** Each `canvas:drag` runs ~3 MongoDB
  queries (`assertNodeAccess`). At ~600 drags/s the server issues
  ~2,100 commands/s, relays queue up, and a drag arrives **~65 s** late;
  the backlog needs 66 s to drain after the clients stop.
- **`list tasks` runs `createIndexes` 7 times per request** (2,380 of
  4,393 commands) because index creation sits in the request path.
- **`list nodes` returns 305 KB** of JSON per load (no projection,
  no compression) and peaks at ~26 req/s.
- **One 1.66 MB JavaScript chunk** (486 KB gzip) is downloaded for every
  route, including the landing and login pages.
- **Landing page Lighthouse 41** (TBT 1.8 s); login 74.
- **Canvas with 500 nodes**: 25–41 fps while dragging, panning or zooming.
