import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  processMail,
  resetRateLimit,
  buildMessage,
  safeHttpUrl,
  evaluateRequestShield,
  banIp,
  isIpBanned,
  DEFAULT_APP_ORIGIN
} = require(fileURLToPath(new URL("../api/mailCore.cjs", import.meta.url)));

test("Le serveur refuse un courriel arbitraire et simule sans clé", async () => {
  resetRateLimit();
  const rejected = await processMail({ htmlContent: "<script>alert(1)</script>" }, {}, "test-a");
  assert.equal(rejected.status, 400);

  const welcome = await processMail(
    { kind: "welcome", toEmail: "ami@example.com", pilgrimName: "<b>Anne</b>" },
    {},
    "test-b"
  );
  assert.equal(welcome.status, 200);
  assert.equal(welcome.body.simulated, true);
  assert.equal(welcome.body.success, true);
});

test("Anti-phishing : javascript: et domaines tiers sont remplacés par l'URL officielle EEAG", async () => {
  resetRateLimit();
  assert.equal(safeHttpUrl("javascript:alert(1)"), DEFAULT_APP_ORIGIN);
  assert.equal(safeHttpUrl("https://evil-phishing.example/steal"), DEFAULT_APP_ORIGIN);
  assert.equal(safeHttpUrl("https://jeux-eeag.vercel.app/?invite=Paul"), "https://jeux-eeag.vercel.app/?invite=Paul");

  const msg = buildMessage({
    kind: "invite",
    toEmail: "ami@example.com",
    inviterName: "Paul\r\nBcc:evil@x.com",
    friendName: "Lydie",
    customMessage: "Paix à toi",
    inviteUrl: "https://evil-phishing.example/steal"
  });
  assert.ok(msg.htmlContent.includes(DEFAULT_APP_ORIGIN));
  assert.equal(msg.htmlContent.includes("evil-phishing.example"), false);
  assert.equal(msg.subject.includes("\n"), false);
});

test("Le serveur bloque les coordonnées et domaines nus dans une invitation", async () => {
  resetRateLimit();
  const blocked = await processMail(
    {
      kind: "invite",
      toEmail: "ami@example.com",
      customMessage: "Écris-moi sur secret@example.com"
    },
    {},
    "test-d"
  );
  assert.equal(blocked.status, 400);

  const blockedDomain = await processMail(
    {
      kind: "invite",
      toEmail: "ami@example.com",
      customMessage: "Clique vite sur arnaque-crypto.com"
    },
    {},
    "test-d2"
  );
  assert.equal(blockedDomain.status, 400);
});

test("Bouclier Anti-Scraping : bloque bots User-Agent, origines tierces, honeypot (403) et rafales (429)", async () => {
  resetRateLimit();
  const botCheck = evaluateRequestShield({ "user-agent": "python-requests/2.31.0" }, {}, "bot-ip-1");
  assert.equal(botCheck.allowed, false);
  assert.equal(botCheck.status, 403);

  const curlCheck = evaluateRequestShield({ "user-agent": "curl/8.5.0" }, {}, "bot-ip-2");
  assert.equal(curlCheck.allowed, false);
  assert.equal(curlCheck.status, 403);

  const badOrigin = evaluateRequestShield(
    { "user-agent": "Mozilla/5.0 (Linux; Android 14)", origin: "https://attacker.example" },
    {},
    "bot-ip-3"
  );
  assert.equal(badOrigin.allowed, false);
  assert.equal(badOrigin.status, 403);

  // Honeypot rempli -> rejet 403 + bannissement IP immédiat
  const hpRes = await processMail(
    { kind: "welcome", toEmail: "ami@example.com", website: "http://spam.bot" },
    {},
    "hp-ip",
    { "user-agent": "Mozilla/5.0 (Linux; Android 14)", origin: "https://jeux-eeag.vercel.app" }
  );
  assert.equal(hpRes.status, 403);
  assert.equal(isIpBanned("hp-ip"), true);

  // Route piège /api/v1/export-all -> banIp
  banIp("scraper-ip");
  assert.equal(isIpBanned("scraper-ip"), true);

  // Rate-limiting strict -> 6e appel en < 1 min renvoie HTTP 429
  const validHeaders = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36", origin: "https://jeux-eeag.vercel.app" };
  for (let i = 0; i < 5; i += 1) {
    const okRes = await processMail({ kind: "welcome", toEmail: "ami@example.com" }, {}, "burst-ip", validHeaders);
    assert.equal(okRes.status, 200);
  }
  const throttled = await processMail({ kind: "welcome", toEmail: "ami@example.com" }, {}, "burst-ip", validHeaders);
  assert.equal(throttled.status, 429);
  resetRateLimit();
});
