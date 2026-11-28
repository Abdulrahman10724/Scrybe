import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

export const PERF_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_DIR = path.resolve(PERF_DIR, "..");
export const BACKEND_DIR = path.join(REPO_DIR, "Ligma_backend");
export const FRONTEND_DIR = path.join(REPO_DIR, "Ligma_frontend", "Frontend");

// Packages the backend already depends on (mongodb, mongodb-memory-server, bcryptjs).
export const backendRequire = createRequire(path.join(BACKEND_DIR, "package.json"));
export const backendModule = (relative) => import(pathToFileURL(path.join(BACKEND_DIR, relative)).href);
