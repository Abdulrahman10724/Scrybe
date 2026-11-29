// REST latency/throughput with autocannon against a seeded local server.
// Usage: node rest-bench.mjs [--duration 10] [--connections 20] [--json out.json]
import autocannon from "autocannon";
import { writeFileSync } from "node:fs";
import { arg, login, percentile, seed, startServer, sumCommands } from "./lib/harness.mjs";

const duration = Number(arg("duration", 10));
const connections = Number(arg("connections", 20));

const server = await startServer();
const data = await seed(server.mongoUri);
const token = await login(server.baseUrl, data.users[1].email); // a member, not the owner
const w = data.workspaceId;

// Each endpoint is benchmarked with whatever the frontend requests by default.
const targets = {
  "list nodes": `/api/v1/workspaces/${w}/canvas/nodes`,
  "list tasks": `/api/v1/workspaces/${w}/tasks`,
  "list events": `/api/v1/workspaces/${w}/events`,
  "list workspaces": "/api/v1/workspaces",
};

let ipCounter = 0;
const results = {};
for (const [name, path] of Object.entries(targets)) {
  // Warm-up (JIT, connection pool, first-request index creation).
  await autocannon({ url: `${server.baseUrl}${path}`, connections: 2, amount: 50, headers: { Authorization: `Bearer ${token}`, "X-Forwarded-For": "10.200.0.1" } });
  await server.reset();
  const samples = [];
  const instance = autocannon({
    url: `${server.baseUrl}${path}`,
    connections,
    duration,
    headers: { Authorization: `Bearer ${token}` },
    // Spread requests over many client IPs so the per-IP rate limits
    // (5,000 per 15 min) do not turn this into a 429 benchmark.
    requests: [
      {
        setupRequest: (req) => {
          ipCounter += 1;
          req.headers = {
            ...req.headers,
            "X-Forwarded-For": `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`,
          };
          return req;
        },
      },
    ],
  });
  // Exact per-response latencies (autocannon itself reports p90/p97.5, not p95).
  instance.on("response", (client, statusCode, resBytes, responseTime) => samples.push(responseTime));
  const result = await instance;
  const stats = await server.stats();
  samples.sort((a, b) => a - b);
  results[name] = {
    p50: Number(percentile(samples, 50).toFixed(1)),
    p95: Number(percentile(samples, 95).toFixed(1)),
    p99: Number(percentile(samples, 99).toFixed(1)),
    reqPerSec: Math.round(result.requests.average),
    non2xx: result.non2xx,
    avgResponseKB: Number((result.throughput.average / Math.max(result.requests.average, 1) / 1024).toFixed(1)),
    mongoCommandsPerRequest: Number((sumCommands(stats.commands) / Math.max(result.requests.total, 1)).toFixed(2)),
    commandsByType: stats.commands,
    serverCpuPercent: Math.round(stats.cpuPercent),
  };
  console.log(name, JSON.stringify(results[name]));
}

await new Promise((resolve) => setTimeout(resolve, 1000)); // let in-flight requests finish
await server.stop();
const out = arg("json");
if (out) writeFileSync(out, JSON.stringify({ duration, connections, results }, null, 2));
