// Lighthouse (mobile, default throttling) for "/" and "/login" against
// `vite preview` of a production build. The backend is NOT running, so this
// measures the static frontend only. Needs Chrome (CHROME_PATH if not found).
//
// Usage: node lighthouse.mjs [--json out.json]
import { execSync, spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import { FRONTEND_DIR } from "./lib/paths.mjs";
import { arg } from "./lib/harness.mjs";

const PORT = 4179;
execSync("npx vite build", { cwd: FRONTEND_DIR, stdio: "ignore" });
const preview = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], {
  cwd: FRONTEND_DIR,
  shell: true,
  stdio: "ignore",
});
await new Promise((resolve) => setTimeout(resolve, 4000));

const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--no-sandbox"] });
const results = {};
try {
  for (const route of ["/", "/login"]) {
    const runnerResult = await lighthouse(`http://localhost:${PORT}${route}`, {
      port: chrome.port,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      formFactor: "mobile",
    });
    const { categories, audits } = runnerResult.lhr;
    results[route] = {
      performance: Math.round(categories.performance.score * 100),
      accessibility: Math.round(categories.accessibility.score * 100),
      bestPractices: Math.round(categories["best-practices"].score * 100),
      seo: Math.round(categories.seo.score * 100),
      fcpMs: Math.round(audits["first-contentful-paint"].numericValue),
      lcpMs: Math.round(audits["largest-contentful-paint"].numericValue),
      tbtMs: Math.round(audits["total-blocking-time"].numericValue),
      cls: Number(audits["cumulative-layout-shift"].numericValue.toFixed(3)),
    };
    console.log(route, results[route]);
  }
} finally {
  await chrome.kill();
  preview.kill();
  if (process.platform === "win32") {
    try { execSync(`npx kill-port ${PORT}`, { stdio: "ignore" }); } catch { /* best effort */ }
  }
}

const out = arg("json");
if (out) writeFileSync(out, JSON.stringify(results, null, 2));
