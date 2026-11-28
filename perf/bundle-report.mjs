// Builds the frontend into a temp dir with a Vite manifest and reports every
// chunk (raw + gzip) and the initial JS a route downloads: the entry chunk,
// the route's lazy chunk (if any) and their static imports, recursively.
//
// Usage: node bundle-report.mjs [--json out.json]
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { FRONTEND_DIR } from "./lib/paths.mjs";
import { arg } from "./lib/harness.mjs";

const outDir = mkdtempSync(path.join(os.tmpdir(), "scrybe-bundle-"));
execSync(`npx vite build --manifest --outDir "${outDir}" --emptyOutDir`, { cwd: FRONTEND_DIR, stdio: "ignore" });

const manifestPath = [path.join(outDir, ".vite", "manifest.json"), path.join(outDir, "manifest.json")].find(existsSync);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

const sizeOf = (file) => {
  const buffer = readFileSync(path.join(outDir, file));
  return { raw: buffer.length, gzip: zlib.gzipSync(buffer, { level: 9 }).length };
};
const kb = (bytes) => Number((bytes / 1024).toFixed(1));

const chunks = Object.values(manifest)
  .filter((entry) => entry.file.endsWith(".js"))
  .map((entry) => ({ file: entry.file, src: entry.src || entry.name || "", ...sizeOf(entry.file) }))
  .sort((a, b) => b.raw - a.raw);
const css = Object.values(manifest)
  .flatMap((entry) => entry.css || [])
  .filter((file, i, all) => all.indexOf(file) === i)
  .map((file) => ({ file, ...sizeOf(file) }));

const closure = (keys) => {
  const seen = new Set();
  const visit = (key) => {
    if (!manifest[key] || seen.has(key)) return;
    seen.add(key);
    (manifest[key].imports || []).forEach(visit);
  };
  keys.forEach(visit);
  return [...seen].map((key) => manifest[key].file).filter((file) => file.endsWith(".js"));
};

const entryKey = Object.keys(manifest).find((key) => manifest[key].isEntry);
// Pages each route renders. Lazy pages have their own manifest key; eager
// pages are already inside the entry closure.
const ROUTES = {
  "/": ["src/pages/LandingPage.jsx"],
  "/login": ["src/pages/LoginPage.jsx"],
  "/dashboard": ["src/pages/DashboardPage.jsx"],
  "/workspace/:id/canvas": ["src/pages/WorkspacePage.jsx", "src/pages/CanvasPage.jsx"],
};

const routes = {};
for (const [route, pages] of Object.entries(ROUTES)) {
  const files = closure([entryKey, ...pages.filter((page) => manifest[page])]);
  const total = files.reduce((acc, file) => {
    const size = sizeOf(file);
    return { raw: acc.raw + size.raw, gzip: acc.gzip + size.gzip };
  }, { raw: 0, gzip: 0 });
  routes[route] = { chunks: files.length, rawKB: kb(total.raw), gzipKB: kb(total.gzip) };
}

const result = {
  totalJs: { rawKB: kb(chunks.reduce((n, c) => n + c.raw, 0)), gzipKB: kb(chunks.reduce((n, c) => n + c.gzip, 0)), chunks: chunks.length },
  routes,
  chunks: chunks.map((chunk) => ({ file: chunk.file, src: chunk.src, rawKB: kb(chunk.raw), gzipKB: kb(chunk.gzip) })),
  css: css.map((file) => ({ file: file.file, rawKB: kb(file.raw), gzipKB: kb(file.gzip) })),
};

console.log("Initial JS per route:", JSON.stringify(routes, null, 2));
console.log("Total JS:", result.totalJs);
rmSync(outDir, { recursive: true, force: true });
const out = arg("json");
if (out) writeFileSync(out, JSON.stringify(result, null, 2));
