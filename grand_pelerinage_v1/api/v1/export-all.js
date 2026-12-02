import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { banIp, extractClientIp } = require("../mailCore.cjs");

/**
 * Route piège (Honeypot Anti-Scraping) — jamais appelée par un utilisateur humain.
 * Bannit temporairement l'IP appelante.
 */
export default function exportAllHoneypot(req, res) {
  const ip = extractClientIp(req);
  banIp(ip);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(403).json({ success: false, error: "Accès interdit." });
}

