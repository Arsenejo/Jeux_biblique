import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_APP_IDENTITY,
  sanitizeSafeUrl,
  sanitizeCoordinate,
  sanitizeEmailField,
  sanitizeAppIdentity,
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsDirectionsUrl
} from "../src/services/appIdentity.js";
import {
  loadAppIdentity,
  saveAppIdentity,
  buildFullAdminBackupPayload
} from "../src/services/adminAnalytics.js";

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

test("Identité & Map — Validation stricte des URLs, logos data:image raster (anti-SVG/XSS) et coordonnées GPS", () => {
  // URLs sécurisées
  assert.equal(sanitizeSafeUrl("https://maps.app.goo.gl/abc123"), "https://maps.app.goo.gl/abc123");
  assert.equal(sanitizeSafeUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeSafeUrl("http://insecure.example/logo.png"), "");
  assert.equal(sanitizeSafeUrl("data:text/html,<script>alert(1)</script>", { allowDataImage: true }), "");
  assert.equal(sanitizeSafeUrl("data:image/svg+xml;base64,PHN2Zz4=", { allowDataImage: true }), "");
  assert.equal(
    sanitizeSafeUrl("data:image/png;base64,iVBORw0KGgo=", { allowDataImage: true }),
    "data:image/png;base64,iVBORw0KGgo="
  );

  // Coordonnées & E-mail
  assert.equal(sanitizeCoordinate("6,4922", -90, 90), "6.4922");
  assert.equal(sanitizeCoordinate("95.1", -90, 90), "");
  assert.equal(sanitizeCoordinate("-6.5856", -180, 180), "-6.5856");
  assert.equal(sanitizeEmailField("contact@eeag-issia.org"), "contact@eeag-issia.org");
  assert.equal(sanitizeEmailField("pas-un-email"), "");

  // Carte Google Maps embarquée toujours confinée sur https://maps.google.com/maps
  const clean = sanitizeAppIdentity({
    appName: "<b>Mon App</b>",
    churchName: "Église Assemblée de la Grâce",
    cityCountry: "Issia · Côte d'Ivoire",
    latitude: "6.4922",
    longitude: "-6.5856",
    mapUrl: "https://maps.app.goo.gl/eeagissia"
  });
  assert.equal(clean.appName, "bMon App/b");
  const embed = buildGoogleMapsEmbedUrl(clean);
  assert.ok(embed.startsWith("https://maps.google.com/maps?q=6.4922%2C-6.5856"));
  assert.ok(embed.includes("output=embed"));
  assert.equal(buildGoogleMapsDirectionsUrl(clean), "https://maps.app.goo.gl/eeagissia");
});

test("Identité & Map — Sauvegarde, rechargement local et présence dans le backup /admin", async () => {
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    assert.equal(loadAppIdentity().churchName, DEFAULT_APP_IDENTITY.churchName);
    const saved = await saveAppIdentity({
      appName: "Pèlerinage EEAG",
      churchName: "Église Évangélique Assemblée de la Grâce",
      cityCountry: "Issia · Haut-Sassandra",
      serviceTimes: "Dimanche 8h30 & Mercredi 18h30",
      phone: "+225 07 00 00 00 00"
    });
    assert.equal(saved.appName, "Pèlerinage EEAG");
    assert.equal(loadAppIdentity().cityCountry, "Issia · Haut-Sassandra");
    assert.equal(loadAppIdentity().phone, "+225 07 00 00 00 00");

    const backup = buildFullAdminBackupPayload();
    assert.equal(backup.appIdentity.appName, "Pèlerinage EEAG");
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("Atelier & UX — Question agrandie (.exercise-question-box), chronomètre réarmé sur Recommencer et fiche Église câblée", () => {
  const mainSrc = fs.readFileSync(path.join(appRoot, "src", "main.jsx"), "utf8");
  const cssSrc = fs.readFileSync(path.join(appRoot, "src", "styles.css"), "utf8");
  const adminSrc = fs.readFileSync(path.join(appRoot, "src", "features", "admin", "AdminPortalApp.jsx"), "utf8");

  // Régression bug SyntheticEvent sur Recommencer / Effacer
  assert.equal(mainSrc.includes("onClick={resetStageExercise}"), false, "Ne jamais passer resetStageExercise sans wrapper (SyntheticEvent)");
  assert.ok(mainSrc.includes("onClick={() => resetStageExercise()}"), "Recommencer et Effacer doivent invoquer resetStageExercise()");
  assert.ok(mainSrc.includes('!("nativeEvent" in stageOverride)'), "resetStageExercise doit rejeter tout événement DOM");

  // Question proéminente et lisible
  assert.ok(mainSrc.includes("exercise-question-box"));
  assert.ok(cssSrc.includes(".exercise-question-text"));

  // Fiche Église / Map & Paramètres /admin
  assert.ok(mainSrc.includes("ChurchInfoModal"));
  assert.ok(adminSrc.includes("saveAppIdentity"));
  assert.ok(adminSrc.includes("compressLogoFileToDataUrl"));
});
