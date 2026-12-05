import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const require = createRequire(import.meta.url);
const {
  processMail,
  isAllowedOrigin,
  banIp,
  extractClientIp,
  MAX_BODY_BYTES
} = require("./api/mailCore.cjs");

function attachApiMiddlewares(middlewares, env) {
  middlewares.use("/api/v1/export-all", (req, res) => {
    const ip = extractClientIp(req);
    banIp(ip);
    res.statusCode = 403;
    res.setHeader("content-type", "application/json");
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify({ success: false, error: "Accès interdit." }));
  });

  middlewares.use("/api/send-email", (req, res) => {
    const origin = req.headers?.origin || "";
    if (origin && isAllowedOrigin(origin, env)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");

    if (req.method === "OPTIONS") {
      if (origin && !isAllowedOrigin(origin, env)) {
        res.statusCode = 403;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ success: false, error: "Origine refusée." }));
        return;
      }
      res.statusCode = 204;
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ success: false, error: "Méthode refusée." }));
      return;
    }

    const chunks = [];
    let byteLen = 0;
    let aborted = false;
    req.on("data", (chunk) => {
      if (aborted) return;
      byteLen += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
      if (byteLen > MAX_BODY_BYTES) {
        aborted = true;
        res.statusCode = 413;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ success: false, error: "Charge utile trop volumineuse." }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", async () => {
      if (aborted) return;
      let body = {};
      try {
        const raw = Buffer.concat(chunks.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(String(c))))).toString("utf8");
        body = JSON.parse(raw || "{}");
      } catch {
        body = {};
      }
      const ip = extractClientIp(req);
      const result = await processMail(body, env, ip, req.headers || {});
      res.statusCode = result.status;
      res.setHeader("content-type", "application/json");
      if (result.status === 429) {
        res.setHeader("Retry-After", "60");
      }
      res.end(JSON.stringify(result.body));
    });
  });
}

function mailApiPlugin() {
  return {
    name: "mail-api",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.envDir, "");
      attachApiMiddlewares(server.middlewares, env);
    },
    configurePreviewServer(server) {
      const env = loadEnv(server.config.mode, server.config.envDir, "");
      attachApiMiddlewares(server.middlewares, env);
    }
  };
}

function adminAndPwaBuildPlugin() {
  return {
    name: "admin-and-pwa-build",
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist");
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        const html = fs.readFileSync(indexFile, "utf8");
        fs.writeFileSync(path.join(distDir, "admin.html"), html, "utf8");
        const adminDir = path.join(distDir, "admin");
        fs.mkdirSync(adminDir, { recursive: true });
        fs.writeFileSync(path.join(adminDir, "index.html"), html, "utf8");
        const authActionDir = path.join(distDir, "auth", "action");
        fs.mkdirSync(authActionDir, { recursive: true });
        fs.writeFileSync(path.join(authActionDir, "index.html"), html, "utf8");
      }

      // Injecte automatiquement les assets critiques générés dans dist/sw.js pour un vrai mode hors-ligne
      const swPath = path.join(distDir, "sw.js");
      const assetsDir = path.join(distDir, "assets");
      if (fs.existsSync(swPath) && fs.existsSync(assetsDir)) {
        const assetFiles = fs
          .readdirSync(assetsDir)
          .filter((f) => /\.(js|css)$/.test(f) && !/AdminPortal/i.test(f))
          .map((f) => `/assets/${f}`);
        const buildTag = `grand-pelerinage-${Date.now().toString(36)}`;
        let swCode = fs.readFileSync(swPath, "utf8");
        swCode = swCode.replace("__BUILD_CACHE_NAME__", buildTag);
        swCode = swCode.replace("/*__PRECACHE_BUILD_ASSETS__*/", JSON.stringify(assetFiles).slice(1, -1));
        fs.writeFileSync(swPath, swCode, "utf8");
      }
    }
  };
}

export default defineConfig({
  plugins: [react(), mailApiPlugin(), adminAndPwaBuildPlugin()],
  server: {
    host: true,
    port: 5173,
    hmr: {
      overlay: false
    }
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom"],
          firebase: ["firebase/app", "firebase/auth", "firebase/firestore"],
          icons: ["lucide-react"]
        }
      }
    }
  }
});
