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

function isAllowedOrigin(origin, env = process.env) {
  if (!origin) return true;
  try {
    const parsed = new URL(String(origin));
    const isProd = String(env?.VERCEL_ENV || "").toLowerCase() === "production";
    if (isProd && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) {
      return false;
    }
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
  const apiKey = String(env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY || "").trim();
  if (!apiKey) return { valid: false, reason: "Clé de vérification Firebase absente sur le serveur." };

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
    return {
      valid: true,
      uid: user.localId,
      email: user.email || "",
      emailVerified: Boolean(user.emailVerified),
      token: match[1]
    };
  } catch {
    return { valid: false, reason: "Impossible de vérifier la session Firebase." };
  }
}

async function isVerifiedAdminAccount(authCheck, env = {}) {
  if (!authCheck?.valid || !authCheck.emailVerified) return false;
  if (String(authCheck.email || "").toLowerCase() === "koffiayawin@gmail.com") {
    return true;
  }
  const projectId = String(env.VITE_FIREBASE_PROJECT_ID || env.FIREBASE_PROJECT_ID || "defi-jean").trim();
  if (!projectId || !authCheck.uid || !authCheck.token) return false;
  try {
    const resp = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/admins_eglise/${encodeURIComponent(authCheck.uid)}`,
      {
        headers: { Authorization: `Bearer ${authCheck.token}`, accept: "application/json" },
        signal: AbortSignal.timeout(5000)
      }
    );
    if (!resp.ok) return false;
    const doc = await resp.json().catch(() => ({}));
    const role = doc?.fields?.role?.stringValue || "";
    return ["super_admin", "moderateur", "enseignant"].includes(role);
  } catch {
    return false;
  }
}

function footer() {
  return "Le Grand Pèlerinage de la Bible • Église Évangélique Assemblée de la Grâce, Issia (Côte d'Ivoire).";
}

function resolvePilgrimTitle(stagesCount = 0) {
  if (stagesCount >= 180) return "👑 Ambassadeur de la Parole";
  if (stagesCount >= 90) return "🕊️ Témoin Fidèle";
  if (stagesCount >= 30) return "📜 Disciple Assidu";
  if (stagesCount >= 5) return "🥾 Pèlerin en Marche";
  return "🌱 Petit Explorateur";
}

function shell({
  preheader = "",
  badge = "LE GRAND PÈLERINAGE",
  title = "",
  subtitle = "",
  inner = "",
  ctaLabel = "",
  ctaUrl = DEFAULT_APP_ORIGIN,
  verseText = "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
  verseRef = "Psaume 119:105"
}) {
  const safePreheader = escapeHtml(preheader);
  const safeCtaUrl = safeHttpUrl(ctaUrl);
  const ctaBlock = ctaLabel
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:24px 0 8px;">
         <tr>
           <td align="center">
             <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#159447;background-image:linear-gradient(135deg,#159447 0%,#0f7a3a 100%);color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none;padding:14px 28px;border-radius:12px;letter-spacing:0.01em;box-shadow:0 4px 14px rgba(21,148,71,0.28);">
               ${ctaLabel}
             </a>
           </td>
         </tr>
         <tr>
           <td align="center" style="padding-top:10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:11.5px;color:#64748b;">
             Ou ouvre directement : <a href="${safeCtaUrl}" style="color:#0b5d99;text-decoration:underline;">${safeCtaUrl}</a>
           </td>
         </tr>
       </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef4fa;color:#17324d;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${safePreheader}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#eef4fa;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #d7e5f2;box-shadow:0 12px 32px rgba(7,55,99,0.09);">
          <!-- EN-TÊTE ROYAL BLEU & ÉMERAUDE -->
          <tr>
            <td style="background-color:#073763;background-image:linear-gradient(135deg,#073763 0%,#0b5d99 64%,#159447 100%);padding:28px 32px 26px;text-align:center;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 14px;">
                <tr>
                  <td style="background-color:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:6px 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.1em;color:#e0f2fe;text-transform:uppercase;">
                    ✦ ${badge}
                  </td>
                </tr>
              </table>
              <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.28;font-weight:700;color:#ffffff;">
                ${title}
              </h1>
              ${subtitle ? `<p style="margin:8px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:14px;line-height:1.5;color:#dbeafe;">${subtitle}</p>` : ""}
            </td>
          </tr>

          <!-- CORPS DU MESSAGE -->
          <tr>
            <td style="padding:28px 32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;line-height:1.65;color:#1e3a56;">
              ${inner}
              ${ctaBlock}

              <!-- VERSET DE MÉDITATION (LSG 1910) -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:24px;background-color:#fbfaf5;border:1px solid #efe6cf;border-left:4px solid #c8963e;border-radius:12px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:14.5px;line-height:1.6;font-style:italic;color:#334155;">
                      « ${verseText} »
                    </p>
                    <p style="margin:6px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:12px;font-weight:700;color:#9a6b1f;letter-spacing:0.03em;">
                      — ${verseRef} (Louis Segond 1910)
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- PIED DE PAGE OFFICIEL DE L'ÉGLISE -->
          <tr>
            <td style="background-color:#f8fbfe;border-top:1px solid #e2ecf5;padding:20px 28px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
              <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#073763;">
                ✝ Église Évangélique Assemblée de la Grâce
              </p>
              <p style="margin:0 0 8px;font-size:12px;color:#4f6273;">
                Issia, Côte d'Ivoire · Compagnon biblique gratuit &amp; sans publicité
              </p>
              <p style="margin:0;font-size:11px;color:#64748b;line-height:1.5;">
                ${footer()}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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
    const safeEmail = escapeHtml(toEmail);
    const isGoogle = String(body.authProvider || "").toLowerCase() === "google";
    const authLabel = isGoogle ? "Compte Google (connexion 1-clic)" : "Adresse e-mail &amp; Mot de passe";
    const loginUrl = DEFAULT_APP_ORIGIN;
    return {
      toEmail,
      toName: cleanName,
      subject: "Bienvenue dans Le Grand Pèlerinage de la Bible — Tes identifiants",
      htmlContent: shell({
        preheader: `Bienvenue ${cleanName} ! Retrouve tes identifiants et commence ton parcours biblique.`,
        badge: "BIENVENUE SUR LE SENTIER",
        title: `Paix et grâce, ${name}`,
        subtitle: "Ton compte pèlerin est activé et synchronisé sur tous tes appareils.",
        ctaLabel: "Accéder à mon Pèlerinage →",
        ctaUrl: loginUrl,
        verseText: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
        verseRef: "Psaume 119:105",
        inner: `
          <p style="margin:0 0 16px;">
            Quelle joie de t'accueillir dans la famille du <strong>Grand Pèlerinage de la Bible</strong> ! Ta progression, tes versets mémorisés et ton carnet spirituel sont désormais sauvegardés en toute sécurité.
          </p>

          <!-- CARTE IDENTIFIANTS DE CONNEXION -->
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f0f9ff;border:1px solid #bae6fd;border-left:4px solid #159447;border-radius:14px;margin:18px 0;">
            <tr>
              <td style="padding:18px 20px;">
                <p style="margin:0 0 12px;font-size:14px;font-weight:800;color:#073763;letter-spacing:0.02em;">
                  🔐 Tes identifiants de connexion
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="font-size:13.5px;color:#1e3a56;">
                  <tr>
                    <td style="padding:5px 0;color:#475569;width:44%;"><strong>Nom / Pseudo unique</strong></td>
                    <td style="padding:5px 0;font-weight:700;color:#073763;">${name}</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;color:#475569;border-top:1px solid #dbeafe;"><strong>Adresse e-mail</strong></td>
                    <td style="padding:5px 0;font-weight:700;color:#073763;border-top:1px solid #dbeafe;">${safeEmail}</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;color:#475569;border-top:1px solid #dbeafe;"><strong>Méthode d'accès</strong></td>
                    <td style="padding:5px 0;font-weight:700;color:#159447;border-top:1px solid #dbeafe;">${authLabel}</td>
                  </tr>
                </table>
                <p style="margin:12px 0 0;padding-top:10px;border-top:1px dashed #93c5fd;font-size:12px;line-height:1.5;color:#475569;">
                  ${isGoogle
                    ? "Utilise simplement le bouton « Continuer avec Google » avec cette adresse pour te reconnecter en 1 clic."
                    : "Par mesure de sécurité, ton mot de passe est chiffré et n'est jamais envoyé en clair par courriel. En cas d'oubli, clique sur « Mot de passe oublié ? » sur l'écran de connexion pour recevoir un lien de confirmation."}
                </p>
              </td>
            </tr>
          </table>

          <!-- 3 PILIERS DÉBLOQUÉS -->
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:18px 0 6px;">
            <tr>
              <td width="33.3%" align="center" style="padding:12px 6px;background-color:#f8fbfe;border:1px solid #e2ecf5;border-radius:12px;">
                <div style="font-size:20px;font-weight:800;color:#073763;">272</div>
                <div style="font-size:11.5px;color:#475569;margin-top:2px;">Étapes bibliques</div>
              </td>
              <td width="8"></td>
              <td width="33.3%" align="center" style="padding:12px 6px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;">
                <div style="font-size:20px;font-weight:800;color:#159447;">17</div>
                <div style="font-size:11.5px;color:#166534;margin-top:2px;">Mini-jeux &amp; Pack Vérité</div>
              </td>
              <td width="8"></td>
              <td width="33.3%" align="center" style="padding:12px 6px;background-color:#fffbeb;border:1px solid #fde68a;border-radius:12px;">
                <div style="font-size:20px;font-weight:800;color:#b45309;">66</div>
                <div style="font-size:11.5px;color:#92400e;margin-top:2px;">Livres LSG 1910</div>
              </td>
            </tr>
          </table>`
      })
    };
  }

  if (kind === "progress") {
    const cleanName = sanitizeHeaderText(body.pilgrimName || "Pèlerin", 50) || "Pèlerin";
    const name = escapeHtml(cleanName);
    const xp = Math.min(100000, Math.max(0, Number(body.stats?.xp) || 0));
    const pearls = Math.min(5000, Math.max(0, Number(body.stats?.pearls) || 0));
    const stagesCount = Math.min(400, Math.max(0, Number(body.stats?.stagesCount) || 0));
    const versesCount = Math.min(500, Math.max(0, Number(body.stats?.versesCount) || 0));
    const totalStages = 272;
    const pct = Math.min(100, Math.max(1, Math.round((stagesCount / totalStages) * 100)));
    const rankLabel = resolvePilgrimTitle(stagesCount);
    const stagesWord = stagesCount > 1 ? "étapes" : "étape";
    return {
      toEmail,
      toName: cleanName,
      subject: sanitizeHeaderText(`Ton récapitulatif spirituel — ${stagesCount} ${stagesWord}`, 120),
      htmlContent: shell({
        preheader: `${cleanName} : ${stagesCount} ${stagesWord}, ${versesCount} versets au jardin, ${xp} XP et ${pearls} perles.`,
        badge: "RÉCAPITULATIF SPIRITUEL",
        title: `Trace de ton pèlerinage, ${name}`,
        subtitle: `Rang actuel : ${rankLabel}`,
        ctaLabel: "Poursuivre mon Pèlerinage →",
        ctaUrl: `${DEFAULT_APP_ORIGIN}/#parcours`,
        verseText: "Je cours vers le but, pour remporter le prix de la vocation céleste de Dieu en Jésus-Christ.",
        verseRef: "Philippiens 3:14",
        inner: `
          <p style="margin:0 0 18px;">
            Voici un instantané lumineux de ta marche dans les Écritures. Chaque étape et chaque verset médité est une semence précieuse dans ton cœur.
          </p>

          <!-- BARRE DE PROGRESSION GLOBALE -->
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f8fbfe;border:1px solid #dbe7f2;border-radius:14px;margin-bottom:18px;">
            <tr>
              <td style="padding:16px 18px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                  <tr>
                    <td style="font-size:13px;font-weight:700;color:#073763;">Avancement sur le Grand Sentier</td>
                    <td align="right" style="font-size:13px;font-weight:800;color:#159447;">${stagesCount} / ${totalStages} (${pct}%)</td>
                  </tr>
                </table>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:8px;background-color:#e2ecf5;border-radius:999px;overflow:hidden;">
                  <tr>
                    <td width="${pct}%" style="height:10px;background-color:#159447;background-image:linear-gradient(90deg,#159447,#34d399);border-radius:999px;font-size:1px;line-height:1px;">&nbsp;</td>
                    <td width="${100 - pct}%" style="height:10px;font-size:1px;line-height:1px;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <!-- GRILLE 2x2 DES INDICATEURS CLÉS -->
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:16px;">
            <tr>
              <td width="48%" style="background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:14px;padding:16px;text-align:center;">
                <div style="font-size:22px;margin-bottom:4px;">🧭</div>
                <div style="font-size:24px;font-weight:800;color:#073763;line-height:1.1;">${stagesCount}</div>
                <div style="font-size:12px;font-weight:600;color:#475569;margin-top:4px;">${stagesCount > 1 ? "Étapes accomplies" : "Étape accomplie"}</div>
              </td>
              <td width="4%"></td>
              <td width="48%" style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:14px;padding:16px;text-align:center;">
                <div style="font-size:22px;margin-bottom:4px;">🌱</div>
                <div style="font-size:24px;font-weight:800;color:#159447;line-height:1.1;">${versesCount}</div>
                <div style="font-size:12px;font-weight:600;color:#166534;margin-top:4px;">Versets au jardin</div>
              </td>
            </tr>
            <tr><td colspan="3" style="height:12px;font-size:1px;line-height:1px;">&nbsp;</td></tr>
            <tr>
              <td width="48%" style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:14px;padding:16px;text-align:center;">
                <div style="font-size:22px;margin-bottom:4px;">✨</div>
                <div style="font-size:24px;font-weight:800;color:#b45309;line-height:1.1;">${xp} XP</div>
                <div style="font-size:12px;font-weight:600;color:#92400e;margin-top:4px;">Expérience spirituelle</div>
              </td>
              <td width="4%"></td>
              <td width="48%" style="background-color:#f5f3ff;border:1px solid #ddd6fe;border-radius:14px;padding:16px;text-align:center;">
                <div style="font-size:22px;margin-bottom:4px;">💎</div>
                <div style="font-size:24px;font-weight:800;color:#5b21b6;line-height:1.1;">${pearls}</div>
                <div style="font-size:12px;font-weight:600;color:#6d28d9;margin-top:4px;">Perles de sagesse</div>
              </td>
            </tr>
          </table>

          <p style="margin:8px 0 0;font-size:13.5px;color:#475569;text-align:center;">
            Ta fidélité réjouit le cœur de Dieu. Reviens quand tu le souhaites pour découvrir la prochaine étape ou relever le <strong>Défi du Jour</strong> !
          </p>`
      })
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
    const scrubNameContacts = (value) =>
      String(value || "")
        .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
        .replace(/(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|fr|ci|io|xyz|me|ly)\b)[^\s]*/gi, "")
        .replace(/(?:(?:\+|00)\d{1,3}[\s.-]*)?(?:0|\(0\))[\s.-]*[1-9](?:[\s.-]*\d{2}){4}|\b\d{8,12}\b/g, "");
    const cleanFriend = sanitizeHeaderText(scrubNameContacts(body.friendName) || "Ami", 50) || "Ami";
    const cleanInviter = sanitizeHeaderText(scrubNameContacts(body.inviterName) || "Un pèlerin", 50) || "Un pèlerin";
    const friend = escapeHtml(cleanFriend);
    const inviter = escapeHtml(cleanInviter);
    const inviterStages = Math.min(400, Math.max(0, Number(body.inviterStats?.stagesCount) || 0));
    const inviterXp = Math.min(100000, Math.max(0, Number(body.inviterStats?.xp) || 0));
    const note = custom
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f0f9ff;border:1px solid #bae6fd;border-left:4px solid #0b5d99;border-radius:12px;margin:18px 0;">
           <tr>
             <td style="padding:14px 18px;">
               <p style="margin:0 0 4px;font-size:11.5px;font-weight:700;color:#0b5d99;text-transform:uppercase;letter-spacing:0.06em;">💬 Mot personnel de ${inviter}</p>
               <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:14.5px;color:#0c2742;">« ${escapeHtml(custom)} »</p>
             </td>
           </tr>
         </table>`
      : "";
    const inviterProgressBadge =
      inviterStages > 0 || inviterXp > 0
        ? `<p style="margin:0 0 16px;padding:10px 14px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;font-size:13px;color:#166534;">
             🌿 <strong>${inviter}</strong> a déjà parcouru <strong>${inviterStages} étape(s)</strong> (${inviterXp} XP) et t'invite à marcher ensemble !
           </p>`
        : "";
    const href = safeHttpUrl(body.inviteUrl);
    return {
      toEmail,
      toName: cleanFriend,
      subject: sanitizeHeaderText(`${cleanInviter} t'invite au Grand Pèlerinage`, 120),
      htmlContent: shell({
        preheader: `${cleanInviter} t'invite à découvrir Le Grand Pèlerinage de la Bible (gratuit & sans pub).`,
        badge: "INVITATION FRATERNELLE",
        title: `${inviter} t'invite à marcher`,
        subtitle: "Un voyage interactif, paisible et gratuit au cœur des Écritures",
        ctaLabel: "Rejoindre le Pèlerinage gratuitement →",
        ctaUrl: href,
        verseText: "Voici, oh ! qu'il est agréable, qu'il est doux pour des frères de demeurer ensemble !",
        verseRef: "Psaume 133:1",
        inner: `
          <p style="margin:0 0 14px;">Bonjour <strong>${friend}</strong>,</p>
          <p style="margin:0 0 16px;">
            <strong>${inviter}</strong> souhaite partager avec toi <strong>Le Grand Pèlerinage de la Bible</strong> — une application évangélique gratuite pour explorer la Parole de Dieu avec joie.
          </p>
          ${inviterProgressBadge}
          ${note}
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f8fbfe;border:1px solid #e2ecf5;border-radius:14px;margin:16px 0 6px;">
            <tr>
              <td style="padding:16px 18px;font-size:13.5px;color:#1e3a56;line-height:1.7;">
                <div>✅ <strong>272 étapes bibliques</strong> de la Genèse à l'Apocalypse (Louis Segond 1910)</div>
                <div>✅ <strong>17 mini-jeux de discernement</strong> (Béréens, Bouclier de la Foi, Paraboles, Atlas…)</div>
                <div>✅ <strong>100 % gratuit, sans publicité</strong> et accessible sur téléphone comme sur ordinateur</div>
              </td>
            </tr>
          </table>`
      })
    };
  }

  return { error: "Type de courriel inconnu." };
}

async function processMail(body, env = {}, ip = "local", headers = null) {
  if (headers) {
    const shield = evaluateRequestShield(headers, body && typeof body === "object" ? body : {}, ip);
    if (!shield.allowed) {
      return { status: shield.status, body: { success: false, error: shield.error } };
    }
  } else if (isIpBanned(ip)) {
    return { status: 403, body: { success: false, error: "Accès temporairement bloqué par le bouclier de sécurité." } };
  } else if (body && typeof body === "object" && (String(body.website || "").trim() || String(body.hp_confirm || "").trim())) {
    banIp(ip);
    return { status: 403, body: { success: false, error: "Requête automatisée rejetée." } };
  }

  if (!body || typeof body !== "object") {
    return { status: 400, body: { success: false, error: "Requête invalide." } };
  }

  if (!allowRate(ip)) {
    return { status: 429, body: { success: false, error: "Trop d'envois. Réessayez dans une minute." } };
  }

  // Diagnostic serveur sécurisé strictement réservé aux administrateurs vérifiés (/admin)
  if (body.kind === "health") {
    if (headers) {
      const authHeader = headers["authorization"] || headers["Authorization"] || "";
      const authCheck = await verifyFirebaseIdToken(authHeader, env);
      if (!authCheck.valid) {
        return { status: 401, body: { success: false, error: "Authentification administrateur requise pour le diagnostic courriel." } };
      }
      const adminOk = await isVerifiedAdminAccount(authCheck, env);
      if (!adminOk) {
        return { status: 403, body: { success: false, error: "Accès réservé aux administrateurs vérifiés." } };
      }
    }
    const checkKey = String(env.BREVO_API_KEY || "").trim().replace(/^["']|["']$/g, "");
    const senderEmail = String(env.BREVO_SENDER_EMAIL || "contact@jeux-eeag.vercel.app").trim().replace(/^["']|["']$/g, "");
    if (!checkKey || checkKey.length < 10) {
      return {
        status: 200,
        body: {
          success: false,
          configured: false,
          status: "missing_key",
          senderEmail,
          message: "Aucune clé BREVO_API_KEY configurée dans les variables d'environnement Vercel."
        }
      };
    }
    try {
      const accResp = await fetch("https://api.brevo.com/v3/account", {
        headers: { accept: "application/json", "api-key": checkKey },
        signal: AbortSignal.timeout(5000)
      });
      if (!accResp.ok) {
        return {
          status: 200,
          body: {
            success: false,
            configured: true,
            status: "invalid_key",
            httpStatus: accResp.status,
            senderEmail,
            message: "La clé BREVO_API_KEY sur Vercel est invalide ou révoquée (erreur 401). Régénère une clé API v3 sur Brevo et mets-la à jour dans Vercel."
          }
        };
      }
      return {
        status: 200,
        body: {
          success: true,
          configured: true,
          status: "ok",
          senderEmail,
          message: "Service d'envoi opérationnel et authentifié."
        }
      };
    } catch {
      return {
        status: 200,
        body: {
          success: false,
          configured: true,
          status: "unreachable",
          senderEmail,
          message: "Le serveur de messagerie n'a pas répondu à temps."
        }
      };
    }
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

  // En production (BREVO_API_KEY configurée), exiger systématiquement une session Firebase non-anonyme sur toute requête HTTP
  if (headers) {
    const authHeader = headers["authorization"] || headers["Authorization"] || "";
    const authCheck = await verifyFirebaseIdToken(authHeader, env);
    if (!authCheck.valid) {
      return { status: 401, body: { success: false, error: "Connexion pèlerin requise pour envoyer un courriel." } };
    }
    if (!authCheck.email) {
      return { status: 403, body: { success: false, error: "Un compte pèlerin avec adresse e-mail est requis pour envoyer un courriel." } };
    }
    if (
      (body.kind === "welcome" || body.kind === "progress") &&
      authCheck.email.toLowerCase() !== message.toEmail.toLowerCase()
    ) {
      return { status: 403, body: { success: false, error: "Tu ne peux envoyer ce courriel qu'à l'adresse de ton propre compte." } };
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
      ? "L'envoi par e-mail est momentanément indisponible. Réessaie un peu plus tard."
      : "Le service de courriel n'a pas pu livrer le message pour le moment.";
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
