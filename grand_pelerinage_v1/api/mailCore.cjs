/**
 * Envoi transactionnel Brevo + Bouclier Anti-Scraping, uniquement côté serveur.
 * La clé API n'est jamais lue depuis le navigateur.
 */

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const DEFAULT_APP_ORIGIN = "https://jeux-eeag.vercel.app";
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const BAN_DURATION_MS = 15 * 60 * 1000;
const MAX_TRACKED_IPS = 2000;
const MAX_BODY_BYTES = 16 * 1024;

const hitsByIp = new Map();
const bannedIps = new Map();

const BLOCKED_UA_REGEX = /\b(curl|wget|python-requests|python-urllib|scrapy|go-http-client|java\/|httpclient|libwww-perl|nikto|sqlmap|masscan|zgrab|headlesschrome\/bot)\b/i;

const ALLOWED_ORIGINS = new Set([
  "https://jeux-eeag.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4173"
]);

function pruneMapIfNeeded(map) {
  if (map.size <= MAX_TRACKED_IPS) return;
  const excess = map.size - MAX_TRACKED_IPS + 200;
  let removed = 0;
  for (const key of map.keys()) {
    map.delete(key);
    removed += 1;
    if (removed >= excess) break;
  }
}

function escapeHtml(str = "") {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHeaderText(str = "", maxLen = 60) {
  return String(str ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, maxLen);
}

function isEmail(value) {
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(String(value || ""));
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const parsed = new URL(String(origin));
    if (ALLOWED_ORIGINS.has(parsed.origin)) return true;
    if (parsed.protocol === "https:" && /^jeux-eeag(-[a-z0-9-]+)?\.vercel\.app$/i.test(parsed.hostname)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Liste blanche stricte des domaines autorisés dans les liens d'invitation (anti-phishing).
 */
function safeHttpUrl(value) {
  const raw = String(value || "").trim();
  try {
    const parsed = new URL(raw);
    if (
      (parsed.protocol === "https:" && (parsed.hostname === "jeux-eeag.vercel.app" || /^jeux-eeag-[a-z0-9-]+\.vercel\.app$/i.test(parsed.hostname))) ||
      (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"))
    ) {
      return escapeHtml(parsed.toString());
    }
  } catch {
    // URL invalide ou schéma dangereux (javascript:, data:, domaine tiers)
  }
  return DEFAULT_APP_ORIGIN;
}

function containsContact(value) {
  const text = String(value || "");
  const phone = /(?:(?:\+|00)\d{1,3}[\s.-]*)?(?:0|\(0\))[\s.-]*[1-9](?:[\s.-]*\d{2}){4}|\b\d{8,12}\b/;
  const email = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const url = /(https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|fr|ci|io|xyz|me|ly)\b)[^\s]*/i;
  return phone.test(text) || email.test(text) || url.test(text);
}

function extractClientIp(req) {
  const vercelFwd = req?.headers?.["x-vercel-forwarded-for"];
  if (vercelFwd) return String(vercelFwd).split(",")[0].trim();
  const realIp = req?.headers?.["x-real-ip"];
  if (realIp) return String(realIp).trim();
  const fwd = req?.headers?.["x-forwarded-for"];
  if (fwd) return String(fwd).split(",")[0].trim();
  return req?.socket?.remoteAddress || "inconnu";
}

function banIp(ip, now = Date.now()) {
  const key = String(ip || "inconnu");
  pruneMapIfNeeded(bannedIps);
  bannedIps.set(key, now + BAN_DURATION_MS);
}

function isIpBanned(ip, now = Date.now()) {
  const key = String(ip || "inconnu");
  const until = bannedIps.get(key);
  if (!until) return false;
  if (now >= until) {
    bannedIps.delete(key);
    return false;
  }
  return true;
}

function isBlockedUserAgent(ua) {
  const clean = String(ua || "").trim();
  if (!clean || clean.length < 6) return true;
  return BLOCKED_UA_REGEX.test(clean);
}

function allowRate(ip, now = Date.now()) {
  const key = String(ip || "inconnu");
  pruneMapIfNeeded(hitsByIp);
  const recent = (hitsByIp.get(key) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    hitsByIp.set(key, recent);
    return false;
  }
  recent.push(now);
  hitsByIp.set(key, recent);
  return true;
}

function resetRateLimit() {
  hitsByIp.clear();
  bannedIps.clear();
}

/**
 * Évalue le bouclier anti-scraping sur une requête HTTP entrante.
 * Rejette IP bannie, User-Agent bot/absent, Origin non autorisé et champ honeypot rempli.
 */
function evaluateRequestShield(headers = {}, body = {}, ip = "inconnu", now = Date.now()) {
  if (isIpBanned(ip, now)) {
    return { allowed: false, status: 403, error: "Accès temporairement bloqué par le bouclier de sécurité." };
  }

  const ua = headers["user-agent"] || headers["User-Agent"] || "";
  if (isBlockedUserAgent(ua)) {
    return { allowed: false, status: 403, error: "Client automatisé non autorisé." };
  }

  const origin = headers["origin"] || headers["Origin"] || "";
  if (origin && !isAllowedOrigin(origin)) {
    return { allowed: false, status: 403, error: "Origine de requête refusée." };
  }

  // Champ honeypot invisible aux humains (si rempli par un robot -> bannissement temporaire)
  if (body && typeof body === "object" && (String(body.website || "").trim() || String(body.hp_confirm || "").trim())) {
    banIp(ip, now);
    return { allowed: false, status: 403, error: "Requête automatisée rejetée." };
  }

  return { allowed: true };
}

async function verifyFirebaseIdToken(authHeader, env = {}) {
  const raw = String(authHeader || "");
  const match = raw.match(/^Bearer\s+([A-Za-z0-9._-]+)$/);
  if (!match) return { valid: false, reason: "Jeton d'authentification manquant." };
  const apiKey = env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY || "";
  if (!apiKey) return { valid: true, skipped: true };

  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: match[1] }),
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) return { valid: false, reason: "Session expirée ou jeton invalide." };
    const data = await resp.json().catch(() => ({}));
    const user = Array.isArray(data.users) ? data.users[0] : null;
    if (!user || !user.localId) return { valid: false, reason: "Utilisateur introuvable." };
    return { valid: true, uid: user.localId, email: user.email || "" };
  } catch {
    return { valid: false, reason: "Impossible de vérifier la session Firebase." };
  }
}

function footer() {
  return "Le Grand Pèlerinage de la Bible • Église Évangélique Assemblée de la Grâce, Issia (Côte d'Ivoire).";
}

function shell(title, inner) {
  return `<!DOCTYPE html><html lang="fr"><body style="font-family:Georgia,serif;background:#f4f8fc;color:#17324d;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2ebf3;border-radius:16px;padding:28px;">
      <p style="letter-spacing:.08em;font-size:12px;color:#117a3b;">LE GRAND PÈLERINAGE</p>
      <h1 style="font-size:22px;margin:0 0 12px;">${title}</h1>
      ${inner}
      <p style="font-size:12px;color:#4f6273;margin-top:28px;">${footer()}</p>
    </div>
  </body></html>`;
}

function buildMessage(body) {
  const kind = body.kind;
  const toEmail = String(body.toEmail || "").trim();
  if (!isEmail(toEmail)) {
    return { error: "Adresse de courriel invalide." };
  }

  if (kind === "welcome") {
    const cleanName = sanitizeHeaderText(body.pilgrimName || "Pèlerin", 50) || "Pèlerin";
    const name = escapeHtml(cleanName);
    return {
      toEmail,
      toName: cleanName,
      subject: "Bienvenue dans Le Grand Pèlerinage de la Bible",
      htmlContent: shell(
        `Paix et grâce, ${name}`,
        `<p>Ton parcours, ton jardin de versets et ton carnet restent liés à ce compte.</p>
         <blockquote>« Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. » — Psaume 119:105</blockquote>`
      )
    };
  }

  if (kind === "progress") {
    const cleanName = sanitizeHeaderText(body.pilgrimName || "Pèlerin", 50) || "Pèlerin";
    const name = escapeHtml(cleanName);
    const xp = Math.min(100000, Math.max(0, Number(body.stats?.xp) || 0));
    const pearls = Math.min(5000, Math.max(0, Number(body.stats?.pearls) || 0));
    const stagesCount = Math.min(400, Math.max(0, Number(body.stats?.stagesCount) || 0));
    const versesCount = Math.min(500, Math.max(0, Number(body.stats?.versesCount) || 0));
    return {
      toEmail,
      toName: cleanName,
      subject: sanitizeHeaderText(`Ton récapitulatif spirituel — ${stagesCount} étape(s)`, 120),
      htmlContent: shell(
        `Trace de ton pèlerinage, ${name}`,
        `<p>${stagesCount} étapes · ${versesCount} versets au jardin · ${xp} XP · ${pearls} perles.</p>`
      )
    };
  }

  if (kind === "invite") {
    const custom = String(body.customMessage || "").trim();
    if (custom && containsContact(custom)) {
      return { error: "Le message ne peut pas contenir de coordonnées ni de lien." };
    }
    if (custom.length > 400) {
      return { error: "Le message personnel est trop long." };
    }
    const cleanFriend = sanitizeHeaderText(body.friendName || "Ami", 50) || "Ami";
    const cleanInviter = sanitizeHeaderText(body.inviterName || "Un pèlerin", 50) || "Un pèlerin";
    const friend = escapeHtml(cleanFriend);
    const inviter = escapeHtml(cleanInviter);
    const note = custom ? `<p><em>${escapeHtml(custom)}</em></p>` : "";
    const href = safeHttpUrl(body.inviteUrl);
    return {
      toEmail,
      toName: cleanFriend,
      subject: sanitizeHeaderText(`${cleanInviter} t'invite au Grand Pèlerinage`, 120),
      htmlContent: shell(
        `${inviter} t'invite à marcher`,
        `<p>Bonjour ${friend},</p><p>${inviter} te propose Le Grand Pèlerinage de la Bible.</p>${note}
         <p><a href="${href}">Rejoindre le pèlerinage</a></p>`
      )
    };
  }

  return { error: "Type de courriel inconnu." };
}

async function processMail(body, env = {}, ip = "local", headers = null) {
  if (!body || typeof body !== "object") {
    return { status: 400, body: { success: false, error: "Requête invalide." } };
  }

  if (headers) {
    const shield = evaluateRequestShield(headers, body, ip);
    if (!shield.allowed) {
      return { status: shield.status, body: { success: false, error: shield.error } };
    }
  } else if (isIpBanned(ip)) {
    return { status: 403, body: { success: false, error: "Accès temporairement bloqué par le bouclier de sécurité." } };
  } else if (String(body.website || "").trim() || String(body.hp_confirm || "").trim()) {
    banIp(ip);
    return { status: 403, body: { success: false, error: "Requête automatisée rejetée." } };
  }

  if (!allowRate(ip)) {
    return { status: 429, body: { success: false, error: "Trop d'envois. Réessayez dans une minute." } };
  }

  const message = buildMessage(body);
  if (message.error) {
    return { status: 400, body: { success: false, error: message.error } };
  }

  const apiKey = String(env.BREVO_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (!apiKey || apiKey.length < 10) {
    return {
      status: 200,
      body: {
        success: true,
        simulated: true,
        message: "Service courriel non configuré sur le serveur (BREVO_API_KEY)."
      }
    };
  }

  // En production (BREVO_API_KEY configurée), exiger une session Firebase authentifiée si la clé Web est connue
  if (headers && (env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY)) {
    const authHeader = headers["authorization"] || headers["Authorization"] || "";
    const authCheck = await verifyFirebaseIdToken(authHeader, env);
    if (!authCheck.valid) {
      return { status: 401, body: { success: false, error: "Connexion pèlerin requise pour envoyer un courriel." } };
    }
  }

  const payload = {
    sender: {
      name: String(env.BREVO_SENDER_NAME || "Le Grand Pèlerinage de la Bible").trim().replace(/^["']|["']$/g, ""),
      email: String(env.BREVO_SENDER_EMAIL || "contact@jeux-eeag.vercel.app").trim().replace(/^["']|["']$/g, "")
    },
    to: [{ email: message.toEmail, name: message.toName || "Pèlerin" }],
    subject: message.subject,
    htmlContent: message.htmlContent
  };

  let response;
  try {
    response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    return {
      status: 504,
      body: { success: false, error: "Le service de courriel n'a pas répondu à temps." }
    };
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.warn("[mailCore] Brevo API refusal:", response.status, errorData.code || "", errorData.message || "");
    const rawMsg = String(errorData.message || "").toLowerCase();
    const isAuthKeyError = response.status === 401 || rawMsg.includes("key not found") || rawMsg.includes("unauthorized");
    const friendlyError = isAuthKeyError
      ? "Le service d'e-mail Brevo doit être reconnecté côté serveur (clé API Brevo à renouveler sur Vercel)."
      : errorData.message || "Le service de courriel a refusé l'envoi.";
    if (body.kind === "welcome") {
      return {
        status: 200,
        body: {
          success: false,
          deferred: true,
          error: friendlyError
        }
      };
    }
    return {
      status: 502,
      body: { success: false, error: friendlyError }
    };
  }

  const data = await response.json().catch(() => ({}));
  return { status: 200, body: { success: true, simulated: false, messageId: data.messageId || null } };
}

module.exports = {
  processMail,
  resetRateLimit,
  escapeHtml,
  buildMessage,
  safeHttpUrl,
  isAllowedOrigin,
  isBlockedUserAgent,
  evaluateRequestShield,
  extractClientIp,
  banIp,
  isIpBanned,
  MAX_BODY_BYTES,
  DEFAULT_APP_ORIGIN
};
