import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  processMail,
  isAllowedOrigin,
  extractClientIp,
  MAX_BODY_BYTES
} = require("./mailCore.cjs");

export default async function sendEmail(req, res) {
  const origin = req.headers?.origin || "";
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(origin)) {
      res.status(403).json({ success: false, error: "Origine refusée." });
      return;
    }
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Méthode refusée." });
    return;
  }

  const contentLen = Number(req.headers?.["content-length"] || 0);
  const actualBodyBytes = Buffer.byteLength(
    typeof req.body === "string" ? req.body : JSON.stringify(req.body || {}),
    "utf8"
  );
  if ((Number.isFinite(contentLen) && contentLen > MAX_BODY_BYTES) || actualBodyBytes > MAX_BODY_BYTES) {
    res.status(413).json({ success: false, error: "Charge utile trop volumineuse." });
    return;
  }

  const ip = extractClientIp(req);
  const result = await processMail(req.body || {}, process.env, ip, req.headers || {});
  if (result.status === 429) {
    res.setHeader("Retry-After", "60");
  }
  res.status(result.status).json(result.body);
}
