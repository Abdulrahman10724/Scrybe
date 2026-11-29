// API requests made while clicking through the app in Chrome, on a
// production build (vite preview), counted per step and per endpoint:
// login -> dashboard -> open workspace -> canvas -> tasks -> chat ->
// members -> history -> canvas. Navigation is client-side (clicked links),
// as a user would do it, so in-memory caches are in play.
//
// Usage: node fetch-count.mjs [--json out.json] [--frontend <dir>]
// --frontend measures another checkout (e.g. a worktree of main).
import { writeFileSync } from "node:fs";
import * as chromeLauncher from "chrome-launcher";
import puppeteer from "puppeteer-core";
import { FRONTEND_DIR } from "./lib/paths.mjs";
import { arg, PASSWORD, seed, startServer } from "./lib/harness.mjs";
import { startPreview } from "./lib/preview.mjs";

const frontendDir = arg("frontend", FRONTEND_DIR);
const server = await startServer({ PERF_PORT: "5000", PERF_CLIENT_URL: "http://localhost:5173" });
const data = await seed(server.mongoUri, { nodes: 500 });

const preview = await startPreview(frontendDir);

const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--window-size=1440,900"] });
const browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1440, height: 900 } });
const page = await browser.newPage();

let step = "login";
const requests = [];
page.on("request", (request) => {
  const url = new URL(request.url());
  if (!url.pathname.startsWith("/api/")) return;
  const endpoint = `${request.method()} ${url.pathname.replace(/[0-9a-f]{24}/g, ":id")}${url.search.replace(/[0-9a-f]{24}/g, ":id")}`;
  requests.push({ step, endpoint });
});

const errors = [];
page.on("pageerror", (error) => errors.push(`${step}: ${String(error.message).slice(0, 200)}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`${step}: console: ${message.text().slice(0, 200)}`);
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 2500));
const clickLink = async (suffix) => {
  const clicked = await page.evaluate((s) => {
    const link = [...document.querySelectorAll("a[href]")].find((a) => new URL(a.href).pathname.endsWith(s));
    if (!link) return false;
    link.click();
    return true;
  }, suffix);
  if (!clicked) throw new Error(`no link ending in ${suffix} on ${page.url()}`);
};

const result = { steps: [] };
try {
  await page.goto("http://localhost:5173/login", { waitUntil: "networkidle0" });
  await page.type('input[type="email"]', data.users[0].email);
  await page.type('input[type="password"]', PASSWORD);
  step = "dashboard";
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => location.pathname === "/dashboard", { timeout: 20000 });
  await settle();

  step = "open workspace";
  await page.evaluate((id) => {
    const card = [...document.querySelectorAll("a[href]")].find((a) => a.href.includes(`/workspace/${id}`));
    if (card) card.click();
    else [...document.querySelectorAll("*")].find((el) => el.textContent?.trim() === "Perf Workspace")?.click();
  }, data.workspaceId);
  await page.waitForFunction(() => location.pathname.startsWith("/workspace/"), { timeout: 20000 });
  await settle();

  for (const tab of ["canvas", "tasks", "chat", "members", "history", "canvas"]) {
    step = tab === "canvas" && result.steps.length ? "canvas again" : tab;
    await clickLink(`/${tab}`);
    await settle();
    result.steps.push(step);
  }

  const byStep = {};
  for (const { step: s, endpoint } of requests) {
    byStep[s] ??= {};
    byStep[s][endpoint] = (byStep[s][endpoint] || 0) + 1;
  }
  const byEndpoint = {};
  for (const { endpoint } of requests) byEndpoint[endpoint] = (byEndpoint[endpoint] || 0) + 1;
  result.total = requests.filter((r) => r.step !== "login").length;
  result.byStep = byStep;
  result.byEndpoint = byEndpoint;
  result.duplicates = Object.fromEntries(Object.entries(byEndpoint).filter(([, n]) => n > 1));
  result.errors = errors;
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.disconnect();
  await chrome.kill();
  preview.stop();
  await server.stop();
}

const jsonOut = arg("json", null);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(result, null, 2));
process.exit(0);
