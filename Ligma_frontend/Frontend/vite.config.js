import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import process from "node:process";
import { visualizer } from "rollup-plugin-visualizer";

// ANALYZE=1 npm run build -> dist/stats.html (treemap with gzip sizes).
const analyze = process.env.ANALYZE === "1";

// On Vercel the API must stay same-origin (vercel.json rewrites /api/v1), or
// browsers drop the refresh cookie as third-party and a reload logs users out.
const sameOriginApi = process.env.VERCEL
  ? { "import.meta.env.VITE_API_URL": JSON.stringify("") }
  : {};

export default defineConfig({
  define: sameOriginApi,
  plugins: [
    react(),
    tailwindcss(),
    analyze && visualizer({ filename: "dist/stats.html", gzipSize: true, template: "treemap" }),
  ].filter(Boolean),
  build: {
    rolldownOptions: {
      output: {
        // Stable vendor chunks: they change rarely, so browsers keep them
        // cached across deploys; Konva/motion only load with their routes.
        codeSplitting: {
          groups: [
            { name: "vendor-react", test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/, priority: 30 },
            { name: "vendor-redux", test: /node_modules[\\/](@reduxjs|react-redux|redux|immer|reselect)[\\/]/, priority: 20 },
            { name: "vendor-konva", test: /node_modules[\\/](konva|react-konva|react-reconciler|its-fine)[\\/]/, priority: 20 },
            { name: "vendor-motion", test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
            { name: "vendor-date", test: /node_modules[\\/](date-fns|react-day-picker)[\\/]/, priority: 20 },
            { name: "vendor-socket", test: /node_modules[\\/](socket\.io-client|engine\.io-client|socket\.io-parser|engine\.io-parser)[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
});