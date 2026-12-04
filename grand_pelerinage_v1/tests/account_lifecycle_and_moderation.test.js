import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { INITIAL_COMMUNITY_PRAYERS } from "../src/data/bibleData.js";
import {
  loadAccountStatuses,
  setPlayerAccountBlocked,
  setPlayerLeaderboardHidden,
  saveSystemFlags,
  loadSystemFlags
} from "../src/services/adminAnalytics.js";

const require = createRequire(import.meta.url);
const { buildMessage } = require("../api/mailCore.cjs");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

test("Mail de bienvenue — Inclut les identifiants sécurisés (pseudo, e-mail, méthode, lien) sans jamais exposer de mot de passe", () => {
  const msgPass = buildMessage({
    kind: "welcome",
    toEmail: "david.issia@example.com",
    pilgrimName: "David d'Issia",
    authProvider: "password",
    password: "NE_DOIT_JAMAIS_APPARAITRE"
  });
  assert.ok(msgPass.subject.includes("identifiants"));
  assert.ok(msgPass.htmlContent.includes("David d&#39;Issia"));
  assert.ok(msgPass.htmlContent.includes("david.issia@example.com"));
  assert.ok(msgPass.htmlContent.includes("Mot de passe oublié"));
  assert.equal(msgPass.htmlContent.includes("NE_DOIT_JAMAIS_APPARAITRE"), false, "Un mot de passe en clair ne doit JAMAIS figurer dans un courriel");

  const msgGoogle = buildMessage({
    kind: "welcome",
    toEmail: "esther@example.com",
    pilgrimName: "Esther",
    authProvider: "google"
  });
  assert.ok(msgGoogle.htmlContent.includes("Compte Google"));
});

test("Suppression des fausses données — Zéro prière ou joueur fictif dans bibleData.js et firebase.js", () => {
  assert.deepEqual(INITIAL_COMMUNITY_PRAYERS, [], "INITIAL_COMMUNITY_PRAYERS doit être vide (zéro fausse prière)");
  const firebaseSrc = fs.readFileSync(path.join(appRoot, "src", "services", "firebase.js"), "utf8");
  assert.equal(firebaseSrc.includes("fauxClassementParDefaut"), false, "firebase.js ne doit plus contenir de faux classement");
  assert.equal(firebaseSrc.includes("Marie de Béthanie"), false, "Aucun faux profil dans le classement");
});

test("Contrôle /admin — Masquer/afficher joueurs, bloquer/débloquer comptes et basculer visibilité communautaire", async () => {
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    // Bloquer puis débloquer un compte joueur
    let st = await setPlayerAccountBlocked("uid-123", { blocked: true, pseudo: "SpamUser", reason: "Charte fraternelle" });
    assert.ok(st.blockedUids["uid-123"]);
    assert.equal(loadAccountStatuses().blockedUids["uid-123"].reason, "Charte fraternelle");

    st = await setPlayerAccountBlocked("uid-123", { blocked: false, pseudo: "SpamUser" });
    assert.equal(st.blockedUids["uid-123"], undefined);

    // Masquer puis réafficher un joueur au classement
    st = await setPlayerLeaderboardHidden("uid-456", { hidden: true, pseudo: "Discrète" });
    assert.equal(st.hiddenLeaderboardUids["uid-456"], true);
    st = await setPlayerLeaderboardHidden("uid-456", { hidden: false, pseudo: "Discrète" });
    assert.equal(st.hiddenLeaderboardUids["uid-456"], undefined);

    // Basculer l'affichage des sections communautaires
    await saveSystemFlags({ showPrayerWall: false, showLeaderboard: false, showChurchGroups: false });
    const flags = loadSystemFlags();
    assert.equal(flags.showPrayerWall, false);
    assert.equal(flags.showLeaderboard, false);
    assert.equal(flags.showChurchGroups, false);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("Mot de passe oublié, Profil connecté complet et Landing Page V2.1 — Intégrité et zéro jargon interne", () => {
  const firebaseSrc = fs.readFileSync(path.join(appRoot, "src", "services", "firebase.js"), "utf8");
  assert.ok(firebaseSrc.includes("export async function sendPelerinPasswordReset"));
  assert.ok(firebaseSrc.includes("export async function changePelerinPassword"));
  assert.ok(firebaseSrc.includes("export async function sendPelerinVerificationEmail"));
  assert.ok(firebaseSrc.includes('auth.languageCode = "fr"'));

  const profileSrc = fs.readFileSync(path.join(appRoot, "src", "components", "ConnectedProfileDetailsCard.jsx"), "utf8");
  assert.ok(profileSrc.includes("changePelerinPassword"));
  assert.ok(profileSrc.includes("sendPelerinPasswordReset"));
  assert.ok(profileSrc.includes("PILGRIM_AVATARS"));

  const landingSrc = fs.readFileSync(path.join(appRoot, "src", "components", "WelcomeLanding.jsx"), "utf8");
  assert.ok(landingSrc.includes("272"));
  assert.ok(landingSrc.includes("17"));
  assert.ok(landingSrc.includes("Pack Vérité"));
  assert.equal(landingSrc.includes("Brevo"), false, "WelcomeLanding ne doit exposer aucun fournisseur interne (Brevo)");
});

