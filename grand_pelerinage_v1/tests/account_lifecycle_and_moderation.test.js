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
const { buildMessage, processMail, resetRateLimit } = require("../api/mailCore.cjs");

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

test("Mot de passe oublié (Joueurs & Admins), Confirmation par e-mail, Profil complet et Landing Page V2.2", () => {
  const firebaseSrc = fs.readFileSync(path.join(appRoot, "src", "services", "firebase.js"), "utf8");
  assert.ok(firebaseSrc.includes("export async function sendPelerinPasswordReset"));
  assert.ok(firebaseSrc.includes("export async function changePelerinPassword"));
  assert.ok(firebaseSrc.includes("export async function sendPelerinVerificationEmail"));
  assert.ok(firebaseSrc.includes("export async function deletePelerinAccountCompletely"));
  assert.ok(firebaseSrc.includes('auth.languageCode = "fr"'));
  assert.ok(firebaseSrc.includes("sendEmailVerification(user)"), "L'inscription doit aussi envoyer un courriel de vérification officiel");

  const profileSrc = fs.readFileSync(path.join(appRoot, "src", "components", "ConnectedProfileDetailsCard.jsx"), "utf8");
  assert.ok(profileSrc.includes("sendPelerinPasswordReset"), "Le changement de mot de passe doit exiger une confirmation par e-mail");
  assert.ok(profileSrc.includes("deletePelerinAccountCompletely"), "Le profil doit permettre la suppression irréversible du compte");
  assert.ok(profileSrc.includes("SUPPRIMER"), "La suppression doit exiger la saisie explicite de SUPPRIMER");
  assert.ok(profileSrc.includes("PILGRIM_AVATARS"));

  const adminSrc = fs.readFileSync(path.join(appRoot, "src", "features", "admin", "AdminPortalApp.jsx"), "utf8");
  assert.ok(adminSrc.includes("Mot de passe oublié ?"), "Le portail /admin doit proposer Mot de passe oublié ?");
  assert.ok(adminSrc.includes('redirectPath: "/admin"'), "La réinitialisation /admin doit rediriger vers /admin après confirmation par e-mail");
  assert.ok(adminSrc.includes("checkMailServerHealth"), "Le portail /admin doit inclure le diagnostic du service courriel");

  const landingSrc = fs.readFileSync(path.join(appRoot, "src", "components", "WelcomeLanding.jsx"), "utf8");
  assert.ok(landingSrc.includes("272"));
  assert.ok(landingSrc.includes("17"));
  assert.ok(landingSrc.includes("logo-pelerinage.svg"));
  assert.ok(landingSrc.includes("JOUER"));
  assert.ok(landingSrc.includes("Se connecter"));
  assert.equal(landingSrc.includes("Brevo"), false, "WelcomeLanding ne doit exposer aucun fournisseur interne (Brevo)");
});

test("Ergonomie V2.2 — Landing par défaut sur /, Sidebar pliable, Étape visible et jeu sans scroll", () => {
  const mainSrc = fs.readFileSync(path.join(appRoot, "src", "main.jsx"), "utf8");
  assert.equal(mainSrc.includes('localStorage.setItem("pelerinage_welcomed"'), false, "La Landing Page ne doit plus être masquée définitivement dans localStorage");
  assert.ok(mainSrc.includes("pelerinage_entered_session_v1"), "La session invitée utilise sessionStorage uniquement");
  assert.ok(mainSrc.includes("sidebarCollapsed"), "La sidebar doit pouvoir être pliée/dépliée");
  assert.ok(mainSrc.includes("sidebar-collapse-btn") && mainSrc.includes("sidebar-toggle-topbar-btn"));
  assert.ok(mainSrc.includes("exercise-step-badge"), "Le numéro d'étape doit être affiché pendant le jeu");
  assert.ok(mainSrc.includes("exercise-back-pill"), "Le bouton retour au sentier doit être compacté dans l'en-tête de l'atelier");
  assert.ok(mainSrc.includes("onAccountDeleted={handleAccountDeleted}"), "La suppression de compte doit réinitialiser l'état local");

  const cssSrc = fs.readFileSync(path.join(appRoot, "src", "styles.css"), "utf8");
  assert.ok(cssSrc.includes(".app-shell.sidebar-collapsed .main-content"));
  assert.ok(cssSrc.includes("grid-template-columns: repeat(2, minmax(0, 1fr))"), "Les 4 choix QCM doivent utiliser une grille 2x2 sur desktop");

  // Les règles Firestore racine et grand_pelerinage_v1 doivent rester strictement identiques et autoriser la suppression par le propriétaire
  const rootRules = fs.readFileSync(path.join(appRoot, "..", "firestore.rules"), "utf8");
  const subRules = fs.readFileSync(path.join(appRoot, "firestore.rules"), "utf8");
  assert.equal(rootRules, subRules, "firestore.rules racine et grand_pelerinage_v1 doivent être identiques");
  assert.ok(rootRules.includes("resource.data.creatorUid == request.auth.uid"));
});

test("Diagnostic serveur /api/send-email — kind: 'health' sans fuite de clé API", async () => {
  resetRateLimit();
  const missing = await processMail({ kind: "health" }, {}, "127.0.0.10");
  assert.equal(missing.status, 200);
  assert.equal(missing.body.configured, false);
  assert.equal(missing.body.status, "missing_key");
});

