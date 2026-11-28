// Canvas frame rate with 500 nodes, measured in Chrome on a production build.
//
// 1. Starts the seeded backend on :5000 (in-memory MongoDB; Redis if running).
// 2. Builds the frontend and serves it with `vite preview` on :5173 (the Vite
//    proxy forwards /api to :5000, like the Vercel rewrite in production).
// 3. Logs in, opens the canvas, and for each gesture records every animation
//    frame (requestAnimationFrame timestamps) while real CDP input runs:
//    wheel zoom, stage pan (drag on empty canvas) and dragging one node.
//
// Usage: node canvas-fps.mjs [--seconds 4] [--headed] [--json out.json]
import { execSync, spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import * as chromeLauncher from "chrome-launcher";
import puppeteer from "puppeteer-core";
import { FRONTEND_DIR } from "./lib/paths.mjs";
import { arg, seed, startServer } from "./lib/harness.mjs";

const SECONDS = Number(arg("seconds", 4));
const HEADED = process.argv.includes("--headed");

const server = await startServer({ PERF_PORT: "5000", PERF_CLIENT_URL: "http://127.0.0.1:5173" });
const data = await seed(server.mongoUri, { nodes: 500 });

execSync("npx vite build", { cwd: FRONTEND_DIR, stdio: "ignore" });
const preview = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", "5173", "--strictPort"], { cwd: FRONTEND_DIR, shell: true, stdio: "ignore" });
for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch("http://127.0.0.1:5173/")).ok) break;
  } catch { /* not up yet */ }
  await new Promise((resolve) => setTimeout(resolve, 500));
}

const chrome = await chromeLauncher.launch({
  chromeFlags: [...(HEADED ? [] : ["--headless=new"]), "--window-size=1440,900", "--disable-background-timer-throttling"],
});
const browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1440, height: 900 } });
const page = await browser.newPage();

const results = {};
try {
  await page.goto("http://127.0.0.1:5173/login", { waitUntil: "networkidle0" });
  await page.type('input[type="email"]', data.users[1].email);
  await page.type('input[type="password"]', "perf-password-123");
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click('button[type="submit"]')]);

  await page.goto(`http://127.0.0.1:5173/workspace/${data.workspaceId}/canvas`, { waitUntil: "networkidle0" });
  await page.waitForSelector(".konvajs-content canvas");
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const box = await page.$eval(".konvajs-content", (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });

  const startProbe = () =>
    page.evaluate(() => {
      window.__frames = [];
      window.__probe = true;
      let last = performance.now();
      const tick = (now) => {
        window.__frames.push(now - last);
        last = now;
        if (window.__probe) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  const stopProbe = () =>
    page.evaluate(() => {
      window.__probe = false;
      const frames = window.__frames.slice(1);
      const total = frames.reduce((a, b) => a + b, 0);
      const sorted = [...frames].sort((a, b) => a - b);
      return {
        fps: Number(((frames.length / total) * 1000).toFixed(1)),
        p95FrameMs: Number(sorted[Math.floor(sorted.length * 0.95)]?.toFixed(1)),
        longFrames: frames.filter((f) => f > 50).length,
        frames: frames.length,
      };
    });

  const measure = async (name, gesture) => {
    await startProbe();
    const end = Date.now() + SECONDS * 1000;
    let i = 0;
    while (Date.now() < end) {
      await gesture(i);
      i += 1;
    }
    results[name] = await stopProbe();
    results[name].inputSteps = i;
    console.log(name, results[name]);
  };

  // Free canvas spot (left of the seeded grid, which starts at x=0).
  const cx = box.x + 60;
  const cy = box.y + box.height - 60;

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await measure("zoom (wheel)", (i) => page.mouse.wheel({ deltaY: i % 40 < 20 ? -60 : 60 }));

  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await measure("pan (drag empty canvas)", (i) => page.mouse.move(cx + Math.sin(i / 15) * 300, cy - Math.abs(Math.cos(i / 15)) * 150));
  await page.mouse.up();

  // Drag the first node; find it on screen through Konva.
  const nodePoint = await page.evaluate(() => {
    const stage = window.Konva?.stages?.[0];
    // A node near the middle of the viewport (corners are covered by UI panels).
    const box = stage.container().getBoundingClientRect();
    const draggable = stage?.find((n) => n.draggable?.() && n !== stage) ?? [];
    const inBand = (n, lo, hi) => {
      const r = n.getClientRect();
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      return cx > box.width * lo && cx < box.width * hi && cy > box.height * lo && cy < box.height * hi;
    };
    // Prefer the middle of the viewport; the pan gesture can leave it empty.
    const shape = draggable.find((n) => inBand(n, 0.35, 0.65)) ?? draggable.find((n) => inBand(n, 0.2, 0.8));
    window.__draggableCount = draggable.length;
    if (!shape) return null;
    const r = shape.getClientRect();
    const c = stage.container().getBoundingClientRect();
    window.__dragShape = shape;
    window.__dragStart = { x: shape.x(), y: shape.y(), name: shape.getClassName(), id: shape.id() };
    return { x: c.left + r.x + Math.min(r.width / 2, 40), y: c.top + r.y + Math.min(r.height / 2, 40) };
  });
  if (nodePoint) {
    await page.mouse.move(nodePoint.x, nodePoint.y);
    await page.mouse.down();
    await measure("drag one node", (i) => page.mouse.move(nodePoint.x + Math.sin(i / 10) * 200, nodePoint.y + Math.cos(i / 10) * 100));
    await page.mouse.up();
    results["drag one node"].moved = await page.evaluate(() => {
      const s = window.__dragShape;
      return { ...window.__dragStart, endX: s?.x(), endY: s?.y() };
    });
  } else {
    results["drag one node"] = { error: "no draggable node on screen", draggable: await page.evaluate(() => window.__draggableCount) };
  }

  results.nodesRendered = await page.evaluate(() => {
    const stage = window.Konva?.stages?.[0];
    return stage ? stage.find("Group").length : null;
  });
} finally {
  await browser.disconnect();
  await chrome.kill();
  preview.kill();
  try { execSync("npx kill-port 5173", { stdio: "ignore" }); } catch { /* best effort */ }
  await server.stop();
}

const out = arg("json");
if (out) writeFileSync(out, JSON.stringify({ seconds: SECONDS, headed: HEADED, results }, null, 2));
