import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_GUEST_POLICY,
  resolveGuestPolicy,
  canGuestAccessEpoch,
  canGuestPlayStage,
  canGuestPlayMiniGame,
  canGuestUseFeature,
  getGuestDiscoverySummary,
  getGuestDailyGamesState,
  recordGuestMiniGamePlay,
  getGuestBlessingDownloadsCount,
  recordGuestBlessingDownload
} from "../src/services/guestAccess.js";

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

test("Mode Découverte Invité — Parcours : 3 étapes gratuites sur Époque 1, Époques 2..7 verrouillées", () => {
  // Utilisateur connecté : accès illimité partout
  assert.equal(canGuestAccessEpoch(5, false).allowed, true);
  assert.equal(
    canGuestPlayStage({ stageId: 50, epochId: 3, stageIndexInEpoch: 10, completedStages: [1, 2, 3, 4], isGuest: false }).allowed,
    true
  );

  // Invité : Époque 1 ouverte, Époques 2..7 verrouillées
  assert.equal(canGuestAccessEpoch(1, true).allowed, true);
  const ep2 = canGuestAccessEpoch(2, true);
  assert.equal(ep2.allowed, false);
  assert.equal(ep2.code, "epoch_locked");

  // Invité : étapes index 0, 1, 2 autorisées ; index 3 (4e étape) verrouillée
  assert.equal(
    canGuestPlayStage({ stageId: 1, epochId: 1, stageIndexInEpoch: 0, completedStages: [], isGuest: true }).allowed,
    true
  );
  assert.equal(
    canGuestPlayStage({ stageId: 3, epochId: 1, stageIndexInEpoch: 2, completedStages: [1, 2], isGuest: true }).allowed,
    true
  );
  const fourth = canGuestPlayStage({ stageId: 4, epochId: 1, stageIndexInEpoch: 3, completedStages: [1, 2, 3], isGuest: true });
  assert.equal(fourth.allowed, false);
  assert.equal(fourth.code, "stage_limit_reached");

  // Rejouer une étape déjà accomplie dans la fenêtre des 3 étapes reste autorisé
  assert.equal(
    canGuestPlayStage({ stageId: 1, epochId: 1, stageIndexInEpoch: 0, completedStages: [1, 2, 3], isGuest: true }).allowed,
    true
  );
});

test("Mode Découverte Invité — Mini-Jeux : 2 jeux découverte (mystery, daily), max 2 parties/jour", () => {
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    // Jeux autorisés en découverte
    assert.equal(canGuestPlayMiniGame("mystery", true, DEFAULT_GUEST_POLICY, 0).allowed, true);
    assert.equal(canGuestPlayMiniGame("daily", true, DEFAULT_GUEST_POLICY, 1).allowed, true);

    // Jeux verrouillés pour invités
    for (const lockedId of ["whoami", "chrono", "pairs", "treasure", "listen", "duel", "characters"]) {
      const check = canGuestPlayMiniGame(lockedId, true, DEFAULT_GUEST_POLICY, 0);
      assert.equal(check.allowed, false, `${lockedId} doit être verrouillé en mode invité`);
      assert.equal(check.code, "game_locked");
    }

    // Compteur quotidien persistant (2 parties/jour max)
    const today = "2026-12-03";
    assert.equal(getGuestDailyGamesState(today).count, 0);
    recordGuestMiniGamePlay("mystery", today);
    recordGuestMiniGamePlay("daily", today);
    assert.equal(getGuestDailyGamesState(today).count, 2);

    const limitCheck = canGuestPlayMiniGame("mystery", true, DEFAULT_GUEST_POLICY, getGuestDailyGamesState(today).count);
    assert.equal(limitCheck.allowed, false);
    assert.equal(limitCheck.code, "daily_game_limit");

    // Réinitialisation automatique le lendemain
    assert.equal(getGuestDailyGamesState("2026-12-04").count, 0);
    assert.equal(canGuestPlayMiniGame("mystery", true, DEFAULT_GUEST_POLICY, 0).allowed, true);

    // Joueur connecté : aucune limite
    assert.equal(canGuestPlayMiniGame("whoami", false, DEFAULT_GUEST_POLICY, 99).allowed, true);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("Mode Découverte Invité — Arène, 66 Livres, Boutique, Fraternité, Carnet, Mémorisation et Cartes de Bénédiction", () => {
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    for (const feat of ["arena", "books66", "shop", "community_prayer", "community_support", "community_group", "duel", "invite", "chest"]) {
      assert.equal(canGuestUseFeature(feat, true).allowed, false, `${feat} doit exiger un compte`);
      assert.equal(canGuestUseFeature(feat, false).allowed, true, `${feat} doit être libre pour connecté`);
    }

    // Carnet : 1 note autorisée, 2e bloquée
    assert.equal(canGuestUseFeature("carnet", true, { carnetCount: 0 }).allowed, true);
    assert.equal(canGuestUseFeature("carnet", true, { carnetCount: 1 }).allowed, false);

    // Mémorisation : 2 versets autorisés, 3e bloqué
    assert.equal(canGuestUseFeature("memorization", true, { memorizedCount: 1 }).allowed, true);
    assert.equal(canGuestUseFeature("memorization", true, { memorizedCount: 2 }).allowed, false);

    // Cartes de bénédiction : 1er thème libre, autres verrouillés ; 1 téléchargement offert, 2e bloqué
    assert.equal(canGuestUseFeature("blessing_theme", true, { themeIndex: 0 }).allowed, true);
    assert.equal(canGuestUseFeature("blessing_theme", true, { themeIndex: 1 }).allowed, false);
    assert.equal(getGuestBlessingDownloadsCount(), 0);
    assert.equal(canGuestUseFeature("blessing_card_download", true).allowed, true);
    recordGuestBlessingDownload();
    assert.equal(canGuestUseFeature("blessing_card_download", true).allowed, false);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test("Mode Découverte Invité — Surcharge dynamique depuis /admin (systemFlags) et désactivation possible", () => {
  const custom = resolveGuestPolicy({
    guestLimitsEnabled: true,
    guestMaxFreeStages: 5,
    guestMaxDailyMiniGames: 4,
    guestMaxCarnetNotes: 2,
    guestMaxLeitnerVerses: 3,
    guestMaxBlessingDownloads: 2
  });
  assert.equal(custom.enabled, true);
  assert.equal(custom.maxFreeStages, 5);
  assert.equal(custom.maxDailyMiniGames, 4);
  assert.equal(canGuestPlayStage({ stageId: 4, epochId: 1, stageIndexInEpoch: 3, completedStages: [1, 2, 3], isGuest: true, policy: custom }).allowed, true);

  // Résumé bandeau découverte
  const summary = getGuestDiscoverySummary({ completedStages: [1, 2], isGuest: true, policy: custom, dailyCountOverride: 1 });
  assert.equal(summary.stagesUsed, 2);
  assert.equal(summary.stagesRemaining, 3);
  assert.equal(summary.gamesRemainingToday, 3);

  // Si l'admin désactive les limites invité -> tout devient libre
  const disabled = resolveGuestPolicy({ guestLimitsEnabled: false });
  assert.equal(disabled.enabled, false);
  assert.equal(canGuestAccessEpoch(6, true, disabled).allowed, true);
  assert.equal(canGuestAccessEpoch("exode", true, disabled).allowed, true);
  assert.equal(canGuestUseFeature("arena", true, {}, disabled).allowed, true);
  assert.equal(getGuestDiscoverySummary({ completedStages: [1, 2], isGuest: true, policy: disabled }), null);
});

test("Mode Découverte Invité — Câblage complet dans main.jsx, Jeux, Communauté, Bénédictions, Mémorisation et /admin", () => {
  // Acceptation de l'ID textuel "racines" pour l'Époque 1
  assert.equal(canGuestAccessEpoch("racines", true).allowed, true);
  assert.equal(canGuestAccessEpoch("exode", true).allowed, false);

  const mainSrc = fs.readFileSync(path.join(appRoot, "src", "main.jsx"), "utf8");
  assert.ok(mainSrc.includes("guest-discovery-banner"), "main.jsx doit afficher le bandeau Mode Découverte");
  assert.ok(mainSrc.includes("GuestUpgradeModal"), "main.jsx doit intégrer GuestUpgradeModal");
  assert.ok(mainSrc.includes("canGuestPlayStage"), "main.jsx doit contrôler le quota d'étapes invité");

  const gamesSrc = fs.readFileSync(path.join(appRoot, "src", "features", "games", "GamesHubView.jsx"), "utf8");
  assert.ok(gamesSrc.includes("canGuestPlayMiniGame"), "GamesHubView doit contrôler les jeux découverte");

  const commSrc = fs.readFileSync(path.join(appRoot, "src", "features", "community", "CommunityGroupsV2.jsx"), "utf8");
  assert.ok(commSrc.includes("canGuestUseFeature"), "CommunityGroupsV2 doit verrouiller la création/participation invité");

  const blessSrc = fs.readFileSync(path.join(appRoot, "src", "components", "BlessingShareModal.jsx"), "utf8");
  assert.ok(blessSrc.includes("blessing_card_download"), "BlessingShareModal doit encadrer le quota découverte");

  const memoSrc = fs.readFileSync(path.join(appRoot, "src", "features", "memorization", "MemorizationHubModal.jsx"), "utf8");
  assert.ok(memoSrc.includes("canGuestUseFeature"), "MemorizationHubModal doit limiter le nombre de versets d'essai");

  const adminSrc = fs.readFileSync(path.join(appRoot, "src", "features", "admin", "AdminPortalApp.jsx"), "utf8");
  assert.ok(adminSrc.includes("guestMaxFreeStages") && adminSrc.includes("guestMaxDailyMiniGames"), "/admin doit permettre d'ajuster les quotas invités");
});

test("Qualité UX Joueur — Zéro jargon technique développeur dans les écrans joueurs", () => {
  const playerFiles = [
    path.join(appRoot, "src", "main.jsx"),
    path.join(appRoot, "src", "features", "notifications", "NotificationCenterModal.jsx"),
    path.join(appRoot, "src", "components", "InviteShareModal.jsx"),
    path.join(appRoot, "src", "components", "AuthModal.jsx"),
    path.join(appRoot, "src", "components", "GuestUpgradeModal.jsx")
  ];
  const forbidden = ["Note technique", "VITE_FIREBASE_VAPID_KEY", "BREVO_API_KEY", "`.env`", "dans Vercel"];
  for (const filePath of playerFiles) {
    const src = fs.readFileSync(filePath, "utf8");
    for (const term of forbidden) {
      assert.equal(src.includes(term), false, `Terme technique « ${term} » interdit dans ${path.basename(filePath)}`);
    }
  }
  const notifEngineSrc = fs.readFileSync(path.join(appRoot, "src", "services", "notificationsEngine.js"), "utf8");
  assert.equal(notifEngineSrc.includes("Note : la clé publique VITE_FIREBASE_VAPID_KEY"), false);
  assert.ok(notifEngineSrc.includes("showLocalBrowserNotification"));
});
