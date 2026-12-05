import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { reconcilePelerinData } from "../src/services/dataReconciliation.js";
import { EPHEMERAL_USER_STORAGE_KEYS } from "../src/services/sessionIsolation.js";

const require = createRequire(import.meta.url);
const mailCore = require("../api/mailCore.cjs");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(appRoot, "..");

function readApp(relPath) {
  return fs.readFileSync(path.join(appRoot, relPath), "utf8");
}

function readRepo(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

test("1. Réconciliation multi-appareils : préserve profileDetails, lampes, clés étendues et force leitnerCards en objet", () => {
  const local = {
    xp: 120,
    pearls: 4,
    lampes: 3,
    completedStages: ["gen-1"],
    leitnerCards: [{ stageId: "gen-1", box: 1, nextReview: 100 }],
    profileDetails: {
      avatar: "🕊️",
      city: "Issia",
      bio: ""
    }
  };
  const cloud = {
    xp: 240,
    pearls: 9,
    lampes: 5,
    completedStages: ["gen-1", "gen-2"],
    leitnerCards: { "gen-1": { box: 2, nextReview: 500 } },
    profileDetails: {
      fullName: "Samuel Kouassi",
      favoriteVerse: "Psaume 23:1",
      bio: "En marche"
    },
    customCloudField: "preserved-value"
  };

  const merged = reconcilePelerinData(local, cloud);
  assert.equal(merged.xp, 240);
  assert.equal(merged.pearls, 9);
  assert.equal(merged.lampes, 5);
  assert.equal(Array.isArray(merged.leitnerCards), false);
  assert.equal(typeof merged.leitnerCards, "object");
  assert.equal(merged.leitnerCards["gen-1"].box, 2);
  assert.equal(merged.profileDetails.avatar, "🕊️");
  assert.equal(merged.profileDetails.city, "Issia");
  assert.equal(merged.profileDetails.fullName, "Samuel Kouassi");
  assert.equal(merged.profileDetails.bio, "En marche");
  assert.equal(merged.customCloudField, "preserved-value");
});

test("2. Isolation de session : toutes les clés sensibles locales sont purgées lors d'un changement de joueur", () => {
  const expectedKeys = [
    "pelerinage_groupe_local",
    "pelerinage_carnet_local",
    "pelerinage_notif_prefs_v2",
    "pelerin_local_uuid"
  ];
  for (const k of expectedKeys) {
    assert.ok(
      EPHEMERAL_USER_STORAGE_KEYS.includes(k),
      `Clé manquante dans EPHEMERAL_USER_STORAGE_KEYS: ${k}`
    );
  }
});

test("3. API Mail Brevo (mailCore.cjs) : rejette localhost en prod et applique une garde d'origine stricte", async () => {
  assert.equal(mailCore.isAllowedOrigin("http://localhost:5173", { VERCEL_ENV: "production" }), false);
  assert.equal(mailCore.isAllowedOrigin("http://127.0.0.1:4173", { VERCEL_ENV: "production" }), false);
  assert.equal(mailCore.isAllowedOrigin("https://jeux-eeag.vercel.app", { VERCEL_ENV: "production" }), true);
  assert.equal(mailCore.isAllowedOrigin("http://localhost:5173", { VERCEL_ENV: "preview" }), true);

  const shieldRes = mailCore.evaluateRequestShield({
    headers: { "user-agent": "curl/8.0.1", "x-forwarded-for": "198.51.100.22" },
    body: {}
  });
  assert.equal(shieldRes.allowed, false);
  assert.equal(shieldRes.status, 403);
  mailCore.resetRateLimit();
});

test("4. Endpoints Vercel /api/send-email.js & vite.config.js : mesure réelle Buffer.byteLength et garde HTTP identiques", () => {
  const rootApi = readRepo("api/send-email.js");
  const subApi = readApp("api/send-email.js");
  assert.match(rootApi, /Buffer\.byteLength\(/);
  assert.match(rootApi, /actualBodyBytes\s*>\s*MAX_BODY_BYTES/);
  assert.match(subApi, /Buffer\.byteLength\(/);
  assert.match(subApi, /actualBodyBytes\s*>\s*MAX_BODY_BYTES/);
  assert.match(rootApi, /require\("\.\/mailCore\.cjs"\)/);
  assert.match(subApi, /createRequire\(import\.meta\.url\)/);

  const viteCfg = readApp("vite.config.js");
  assert.match(viteCfg, /X-Content-Type-Options/);
  assert.match(viteCfg, /byteLen\s*>\s*MAX_BODY_BYTES/);
  assert.match(viteCfg, /req\.destroy\(\)/);
});

test("5. Règles Firestore : parité stricte racine / sous-dossier, nonAnon(), duels bornés et séparation des rôles config_eglise", () => {
  const rootRules = readRepo("firestore.rules");
  const subRules = readApp("firestore.rules");
  assert.equal(rootRules, subRules, "firestore.rules racine et sous-dossier doivent être identiques");

  assert.match(subRules, /function nonAnon\(\)/);
  assert.match(subRules, /function isModeratorOrAbove\(\)/);
  assert.match(subRules, /function noPii\(data\)/);
  assert.match(subRules, /match \/pelerins\/\{uid\}[\s\S]*allow read:\s*if nonAnon\(\) && request\.auth\.uid == uid;/);
  assert.match(subRules, /allow create, update:\s*if isNotBlocked\(\)/);
  assert.match(subRules, /match \/duels_bibliques\/\{duelId\}[\s\S]*affectedKeys\(\)\.hasOnly/);
  assert.match(subRules, /configId == 'systeme' && isSuperAdmin\(\)/);
  assert.match(subRules, /match \/audit_logs\/\{logId\}[\s\S]*allow read:\s*if isSuperAdmin\(\)/);
  assert.doesNotMatch(subRules, /!\('xp' in request\.resource\.data\)/);
});

test("6. En-têtes CSP vercel.json : pas de nonce statique, directives object-src/base-uri/form-action et admin no-store", () => {
  const rootVercel = readRepo("vercel.json");
  const subVercel = readApp("vercel.json");
  assert.match(rootVercel, /object-src 'none'/);
  assert.match(rootVercel, /base-uri 'self'/);
  assert.match(rootVercel, /form-action 'self'/);
  assert.doesNotMatch(rootVercel, /nonce-pelerinage/);
  assert.match(rootVercel, /X-Robots-Tag/);

  assert.match(subVercel, /object-src 'none'/);
  assert.match(subVercel, /base-uri 'self'/);
  assert.match(subVercel, /form-action 'self'/);
  assert.doesNotMatch(subVercel, /nonce-pelerinage/);
});

test("7. Service Worker sw.js : pas de skipWaiting forcé, exclusion /auth/ et /admin, et verification meme origine", () => {
  const sw = readApp("public/sw.js");
  assert.doesNotMatch(sw, /install[\s\S]{0,200}self\.skipWaiting\(\)/);
  assert.match(sw, /self\.addEventListener\("message"/);
  assert.match(sw, /SKIP_WAITING/);
  assert.match(sw, /\/auth\//);
  assert.match(sw, /\/admin/);
  assert.match(sw, /AdminPortal/);
  assert.match(sw, /parsed\.origin === self\.location\.origin/);
});

test("8. Frontend résilient : ErrorBoundary, non-verrouillage exercice (exerciseWon), ref stable modal et correctifs formulaires", () => {
  const errBoundary = readApp("src/components/ErrorBoundary.jsx");
  assert.match(errBoundary, /getDerivedStateFromError/);
  assert.match(errBoundary, /componentDidCatch/);

  const modalHook = readApp("src/hooks/useAccessibleModal.js");
  assert.match(modalHook, /onCloseRef/);
  assert.match(modalHook, /\}, \[isOpen\]\)/);

  const mainSrc = readApp("src/main.jsx");
  assert.match(mainSrc, /const \[exerciseWon, setExerciseWon\] = useState\(false\)/);
  assert.match(mainSrc, /disabled=\{isUsed \|\| exerciseWon\}/);
  assert.match(mainSrc, /disabled=\{exerciseWon\}/);
  assert.match(mainSrc, /<ErrorBoundary>/);
  const idxAdminDecl = mainSrc.indexOf("const [isAdminRoute, setIsAdminRoute]");
  const idxRouteSyncDep = mainSrc.indexOf("[tab, activeGameId, hasSeenLanding, forceShowLanding, user, isAdminRoute]");
  assert.ok(idxAdminDecl > 0 && idxRouteSyncDep > idxAdminDecl, "isAdminRoute doit être déclaré avant le useEffect route-sync (anti-TDZ)");

  const authModal = readApp("src/components/AuthModal.jsx");
  assert.match(authModal, /mode === "register" && password !== confirmPassword/);
  assert.doesNotMatch(authModal, /mode === "register" && confirmPassword && password !== confirmPassword/);

  const profileCard = readApp("src/components/ConnectedProfileDetailsCard.jsx");
  assert.match(profileCard, /setForm\(sanitizeProfileDetails\(profileDetails\)\)/);
  assert.match(profileCard, /Choisir l'emblème \$\{av\}/);

  const arena = readApp("src/components/InfiniteArenaModal.jsx");
  assert.match(arena, /const handleClose = \(\) =>/);
  assert.match(arena, /onAddRewards\?\.\(\{ xp: totalXpEarned, perles: totalPearlsEarned \}\)/);

  const exploGames = readApp("src/features/games/ExplorationChurchGamesView.jsx");
  assert.doesNotMatch(exploGames, /className="input"/);
  assert.match(exploGames, /setWgFeedback\(""\)/);

  const adminApp = readApp("src/features/admin/AdminPortalApp.jsx");
  assert.match(adminApp, /logoInputRef/);
  assert.match(adminApp, /<h1 className="sr-only">/);
});

test("9. CSS & fonts : suppression zoom / @import bloquant, Google Fonts en HTML et spécificité Mode Nuit", () => {
  const indexHtml = readApp("index.html");
  assert.match(indexHtml, /fonts\.googleapis\.com/);

  const css = readApp("src/styles.css");
  assert.doesNotMatch(css, /@import url\(/);
  assert.doesNotMatch(css, /\bzoom:\s*1\./);
  assert.match(css, /\.skip-link/);
  assert.match(css, /body\.night-mode \.option-btn\.selected/);
  assert.match(css, /body\.night-mode \.epoch-card\.active/);
  assert.match(css, /touch-action:\s*none;/);
});
