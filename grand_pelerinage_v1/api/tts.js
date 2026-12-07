import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { isAllowedOrigin, isBlockedUserAgent, extractClientIp } = require("./mailCore.cjs");

const ttsHitsByIp = new Map();
const TTS_RATE_MAX = 30;
const TTS_RATE_WINDOW_MS = 60 * 1000;

function allowTtsRate(ip, now = Date.now()) {
  const key = String(ip || "inconnu");
  const recent = (ttsHitsByIp.get(key) || []).filter((ts) => now - ts < TTS_RATE_WINDOW_MS);
  if (recent.length >= TTS_RATE_MAX) {
    ttsHitsByIp.set(key, recent);
    return false;
  }
  recent.push(now);
  ttsHitsByIp.set(key, recent);
  if (ttsHitsByIp.size > 2000) {
    const firstKey = ttsHitsByIp.keys().next().value;
    if (firstKey) ttsHitsByIp.delete(firstKey);
  }
  return true;
}

export default async function ttsHandler(req, res) {
  const origin = req.headers?.origin || "";
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.status(405).json({ error: "Méthode non autorisée." });
    return;
  }
  if (origin && !isAllowedOrigin(origin)) {
    res.status(403).json({ error: "Origine refusée." });
    return;
  }
  const ua = req.headers?.["user-agent"] || "";
  if (isBlockedUserAgent(ua)) {
    res.status(403).json({ error: "Accès refusé." });
    return;
  }
  const ip = extractClientIp(req);
  if (!allowTtsRate(ip)) {
    res.setHeader("Retry-After", "60");
    res.status(429).json({ error: "Trop de requêtes audio. Patiente quelques secondes." });
    return;
  }

  const rawText = String(req.query?.q || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!rawText) {
    res.status(400).json({ error: "Texte manquant." });
    return;
  }

  try {
    const upstream = await fetch(
      `https://translate.google.com/translate_tts?ie=UTF-8&tl=fr&client=tw-ob&q=${encodeURIComponent(rawText)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/"
        },
        signal: AbortSignal.timeout(8000)
      }
    );
    if (!upstream.ok) {
      res.status(502).json({ error: "Synthèse vocale temporairement indisponible." });
      return;
    }
    const arrayBuf = await upstream.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400");
    res.status(200).send(buf);
  } catch {
    res.status(504).json({ error: "Délai dépassé pour la synthèse vocale." });
  }
}
