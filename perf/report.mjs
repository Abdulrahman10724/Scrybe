// Renders results/<prefix>-*.json into markdown. With --compare, renders a
// before/after table from results/baseline-*.json and results/after-*.json.
//
// Usage: node report.mjs --prefix baseline
//        node report.mjs --compare
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PERF_DIR } from "./lib/paths.mjs";
import { arg } from "./lib/harness.mjs";

const load = (prefix, name) => {
  const file = path.join(PERF_DIR, "results", `${prefix}-${name}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
};

const metrics = (prefix) => {
  const rows = [];
  const bundle = load(prefix, "bundle");
  if (bundle) {
    for (const [route, v] of Object.entries(bundle.routes)) {
      rows.push([`Initial JS ${route} (gzip KB)`, v.gzipKB]);
      rows.push([`Initial JS ${route} (raw KB)`, v.rawKB]);
    }
    rows.push(["Total JS (gzip KB)", bundle.totalJs.gzipKB]);
    rows.push(["Largest chunk (raw KB)", bundle.chunks[0]?.rawKB]);
    rows.push(["JS chunks", bundle.totalJs.chunks]);
  }
  const lighthouse = load(prefix, "lighthouse");
  if (lighthouse) {
    for (const [route, v] of Object.entries(lighthouse)) {
      rows.push([`Lighthouse mobile ${route} performance`, v.performance]);
      rows.push([`Lighthouse ${route} LCP (ms)`, v.lcpMs]);
      rows.push([`Lighthouse ${route} TBT (ms)`, v.tbtMs]);
    }
  }
  const rest = load(prefix, "rest");
  if (rest) {
    for (const [name, v] of Object.entries(rest.results)) {
      rows.push([`REST ${name} p50 (ms)`, v.p50]);
      rows.push([`REST ${name} p95 (ms)`, v.p95]);
      rows.push([`REST ${name} p99 (ms)`, v.p99]);
      rows.push([`REST ${name} req/s`, v.reqPerSec]);
      rows.push([`REST ${name} response (KB)`, v.avgResponseKB]);
      rows.push([`REST ${name} Mongo commands/request`, v.mongoCommandsPerRequest]);
    }
  }
  const socket = load(prefix, "socket");
  if (socket) {
    rows.push(["Socket drag relay p50 (ms)", socket.dragLatencyMs.p50]);
    rows.push(["Socket drag relay p95 (ms)", socket.dragLatencyMs.p95]);
    rows.push(["Socket drag relay p99 (ms)", socket.dragLatencyMs.p99]);
    rows.push(["Socket cursor relay p50 (ms)", socket.cursorLatencyMs.p50]);
    rows.push(["Socket cursor relay p95 (ms)", socket.cursorLatencyMs.p95]);
    rows.push(["Socket cursor relay p99 (ms)", socket.cursorLatencyMs.p99]);
    rows.push(["Socket drag delivered (%)", socket.dragDeliveredPercent]);
    rows.push(["Socket cursor delivered (%)", socket.cursorDeliveredPercent]);
    rows.push(["Socket backlog drain after load (s)", socket.backlogDrainSeconds]);
    rows.push(["Socket server CPU (%)", socket.serverCpuPercent]);
    rows.push(["Socket MongoDB commands/s", socket.mongoCommandsPerSecond]);
  }
  const fps = load(prefix, "fps");
  if (fps) {
    for (const [name, v] of Object.entries(fps.results)) {
      if (v && typeof v === "object" && "fps" in v) {
        rows.push([`Canvas FPS: ${name}`, v.fps]);
        rows.push([`Canvas p95 frame (ms): ${name}`, v.p95FrameMs]);
      }
    }
  }
  const fetches = load(prefix, "fetches");
  if (fetches) {
    rows.push(["API requests, full click-through (after login)", fetches.total]);
    for (const [step, endpoints] of Object.entries(fetches.byStep)) {
      if (step === "login") continue;
      rows.push([`API requests: ${step}`, Object.values(endpoints).reduce((a, b) => a + b, 0)]);
    }
  }
  return rows;
};

if (process.argv.includes("--compare")) {
  const before = new Map(metrics("baseline"));
  const after = new Map(metrics("after"));
  const names = [...new Set([...before.keys(), ...after.keys()])];
  console.log("| Metric | Before | After |");
  console.log("| --- | ---: | ---: |");
  for (const name of names) console.log(`| ${name} | ${before.get(name) ?? "—"} | ${after.get(name) ?? "—"} |`);
} else {
  const prefix = arg("prefix", "baseline");
  console.log("| Metric | Value |");
  console.log("| --- | ---: |");
  for (const [name, value] of metrics(prefix)) console.log(`| ${name} | ${value ?? "—"} |`);
}
