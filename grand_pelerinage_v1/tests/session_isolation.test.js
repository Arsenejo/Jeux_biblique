import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  GUEST_DEFAULT_NAME,
  resolveDisplayedPilgrimName,
  hasGuestDiscoveryProgress,
  persistSessionProfileLocal,
  clearSharedSessionStorage,
  sanitizeGuestLocalStorageOnBoot
} from "../src/services/sessionIsolation.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");

function createMemoryStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key: (i) => Array.from(store.keys())[i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

test("Isolation Session — Un invité ne voit JAMAIS le nom d'un compte précédemment connecté", () => {
  assert.equal(
    resolveDisplayedPilgrimName({ isGuest: true, profileName: "Zorin Os", userDisplayName: "Zorin Os" }),
    GUEST_DEFAULT_NAME
  );
  assert.equal(
    resolveDisplayedPilgrimName({ isGuest: false, profileName: "David d'Issia", userDisplayName: "Zorin Os" }),
    "David d'Issia"
  );
  assert.equal(
    resolveDisplayedPilgrimName({ isGuest: false, profileName: "Ami pèlerin", userDisplayName: "Zorin Os" }),
    "Zorin Os"
  );
});

test("Isolation Session — Un compte connecté n'écrase jamais les clés invité globales et la déconnexion purge tout", () => {
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    // 1. Utilisateur connecté sauvegarde son profil
    persistSessionProfileLocal({
      uid: "uid-zorin",
      isGuest: false,
      profilePayload: { profileName: "Zorin Os", xp: 150, pearls: 5, saved: { completedStages: [1, 2, 3] } },
      saved: { completedStages: [1, 2, 3], xp: 150 }
    });

    // Ses données sont dans sa clé dédiée, PAS dans les clés invité !
    assert.ok(localStorage.getItem("pelerinage_profile_uid-zorin")?.includes("Zorin Os"));
    assert.equal(localStorage.getItem("pelerinage_profile_local"), null);
    assert.equal(localStorage.getItem("pelerinage_progress"), null);

    // 2. Simulation d'un ancien résidu d'avant correctif + notifications + groupe
    localStorage.setItem("pelerinage_profile_local", JSON.stringify({ profileName: "Zorin Os", xp: 150 }));
    localStorage.setItem("pelerinage_progress", JSON.stringify({ completedStages: [1, 2] }));
    localStorage.setItem("pelerinage_notif_inbox_v2", JSON.stringify([{ id: "n1" }]));
    localStorage.setItem("pelerinage_church_group_v2", JSON.stringify({ code: "EEAG26" }));
    localStorage.setItem("pelerinage_night_mode", "true");

    // 3. Déconnexion -> purge toutes les données de session mais conserve le thème nuit
    clearSharedSessionStorage();
    assert.equal(localStorage.getItem("pelerinage_profile_local"), null);
    assert.equal(localStorage.getItem("pelerinage_progress"), null);
    assert.equal(localStorage.getItem("pelerinage_notif_inbox_v2"), null);
    assert.equal(localStorage.getItem("pelerinage_church_group_v2"), null);
    assert.equal(localStorage.getItem("pelerinage_night_mode"), "true");

    // 4. Assainissement au démarrage : si le nom pollué correspond à un cache connecté (pelerinage_profile_<uid>),
    // purge TOUTES les clés partagées (nom, XP, notifs, groupe) tout en préservant pelerinage_profile_<uid> !
    localStorage.setItem("pelerinage_profile_local", JSON.stringify({ profileName: "Zorin Os", xp: 150 }));
    localStorage.setItem("pelerinage_progress", JSON.stringify({ completedStages: [1, 2], xp: 150 }));
    localStorage.setItem("pelerinage_notif_inbox_v2", JSON.stringify([{ id: "n2" }]));
    assert.equal(sanitizeGuestLocalStorageOnBoot(), true);
    assert.equal(localStorage.getItem("pelerinage_profile_local"), null);
    assert.equal(localStorage.getItem("pelerinage_progress"), null);
    assert.equal(localStorage.getItem("pelerinage_notif_inbox_v2"), null);
    assert.ok(localStorage.getItem("pelerinage_profile_uid-zorin")?.includes("Zorin Os"));

    // 5. Assainissement d'un profil invité sans correspondance connecté : réinitialise uniquement le nom
    localStorage.setItem("pelerinage_profile_local", JSON.stringify({ profileName: "Ancien Invité", xp: 25 }));
    assert.equal(sanitizeGuestLocalStorageOnBoot(), true);
    const cleaned = JSON.parse(localStorage.getItem("pelerinage_profile_local"));
    assert.equal(cleaned.profileName, GUEST_DEFAULT_NAME);
    assert.equal(cleaned.xp, 25);

    assert.equal(hasGuestDiscoveryProgress({ completedStages: [], xp: 0, pearls: 0 }), false);
    assert.equal(hasGuestDiscoveryProgress({ completedStages: [1], xp: 25, pearls: 1 }), true);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("Isolation Session — Vérification du câblage dans main.jsx, firebase.js et CommunityGroupsV2.jsx", () => {
  const mainSrc = fs.readFileSync(path.join(appRoot, "src", "main.jsx"), "utf8");
  assert.ok(mainSrc.includes("resolveDisplayedPilgrimName"), "main.jsx doit calculer le nom affiché via resolveDisplayedPilgrimName");
  assert.ok(mainSrc.includes("clearSharedSessionStorage"), "handleLogout doit purger les données locales de session");
  assert.ok(mainSrc.includes("persistSessionProfileLocal"), "main.jsx doit cloisonner la persistance invité vs connecté");
  assert.equal(mainSrc.includes("Recevoir mon bilan par e-mail (Brevo)"), false, "Le libellé du bouton bilan ne doit plus afficher le fournisseur interne (Brevo)");

  const firebaseSrc = fs.readFileSync(path.join(appRoot, "src", "services", "firebase.js"), "utf8");
  assert.equal(
    firebaseSrc.includes('localStorage.setItem("pelerinage_progress"'),
    false,
    "loadPelerinProfile(uid) ne doit jamais écrire les données d'un compte connecté dans la clé invité globale"
  );
});
