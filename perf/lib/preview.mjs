// Production build served by `vite preview` for the browser benchmarks.
import { execSync, spawn } from "node:child_process";
import net from "node:net";

const portInUse = (port, host) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

// `npx` runs through a shell; on Windows killing that shell leaves vite
// running (and still holding the port), so kill the whole process tree.
const killTree = (child) => {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
    } catch {
      /* already gone */
    }
  } else {
    child.kill("SIGTERM");
  }
};

export const startPreview = async (frontendDir, { port = 5173, host = "localhost", build = true } = {}) => {
  // A preview left over from another run would be measured instead of this
  // build, so refuse to start on a busy port.
  if (await portInUse(port, host)) throw new Error(`port ${port} is already in use: stop the other server first`);
  if (build) execSync("npx vite build", { cwd: frontendDir, stdio: "ignore" });
  const child = spawn("npx", ["vite", "preview", "--host", host, "--port", String(port), "--strictPort"], {
    cwd: frontendDir,
    shell: true,
    stdio: "ignore",
  });
  const url = `http://${host}:${port}`;
  for (let i = 0; i < 60; i += 1) {
    if (child.exitCode !== null) throw new Error("vite preview exited");
    try {
      if ((await fetch(`${url}/`)).ok) return { url, stop: () => killTree(child) };
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  killTree(child);
  throw new Error("vite preview did not start");
};
