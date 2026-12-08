import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  HELPER_COSTS,
  computeStageReward,
  spendPearls,
  awardStageCompletion
} from "../src/services/progression.js";
import {
  DEFAULT_ACCESSIBILITY_PREFS
} from "../src/services/accessibilitySettings.js";
import {
  scoreFrenchVoice,
  getEffectiveVoiceRate,
  buildExerciseSpeechText
} from "../src/services/audioSpeech.js";

import {
  FULL_BIBLE_BOOKS,
  TOTAL_BIBLE_CHAPTERS,
  findBibleBookById
} from "../src/services/fullBibleService.js";
import {
  GAME_STAR_REQUIREMENTS,
  isGameUnlockedByStars,
  computeGameStarsEarned,
  rollParcoursStageStar,
  mergeGameCheckpoints,
  formatCheckpointLabel
} from "../src/services/gameProgression.js";
import { reconcilePelerinData } from "../src/services/dataReconciliation.js";
import { sanitizeAppIdentity, DEFAULT_VITRINE_CONFIG } from "../src/services/appIdentity.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");

function readApp(relPath) {
  return fs.readFileSync(path.join(appRoot, relPath), "utf8");
}

test("1. Récompenses rééquilibrées & chronomètre : gains mesurés, 0 perle sur erreur/timeout, bonus rapidité", () => {
  const stage = { id: 11, ref: "Genèse 11:1-9", titre: "Tour de Babel", difficulte: "intermediaire", recompense: { xp: 40, perles: 2 } };

  const fastPerfect = computeStageReward(stage, {
    wrongAttempts: 0,
    timeLeft: 25,
    timeLimit: 40,
    contemplativeMode: false
  });
  assert.equal(fastPerfect.xp, 17, "12 XP base intermédiaire + 5 XP bonus rapidité");
  assert.equal(fastPerfect.pearls, 1, "1 Perle max sur étape intermédiaire réussie du 1er coup");

  const afterTwoErrors = computeStageReward(stage, {
    wrongAttempts: 2,
    timeLeft: 18,
    timeLimit: 40,
    contemplativeMode: false
  });
  assert.equal(afterTwoErrors.xp, 6);
  assert.equal(afterTwoErrors.pearls, 0, "0 Perle en cas d'erreurs multiples");

  const timedOut = computeStageReward(stage, {
    wrongAttempts: 1,
    timeLeft: 0,
    timeLimit: 40,
    contemplativeMode: false
  });
  assert.equal(timedOut.timedOut, true);
  assert.equal(timedOut.pearls, 0);
  assert.equal(timedOut.xp, 5);

  const revealed = computeStageReward(stage, { usedReveal: true });
  assert.equal(revealed.pearls, 0);
  assert.equal(revealed.xp, 4);

  const awarded = awardStageCompletion({ xp: 0, pearls: 5, completedStages: [] }, stage, Date.now(), "racines", {
    wrongAttempts: 0,
    timeLeft: 30,
    timeLimit: 40
  });
  assert.equal(awarded.gainedXp, fastPerfect.xp);
  assert.equal(awarded.gainedPearls, fastPerfect.pearls);
});

test("2. Dépense de Perles (aides bibliques) : vérifie solde suffisant et déduit le coût exact", () => {
  assert.equal(HELPER_COSTS.hint, 1);
  assert.equal(HELPER_COSTS.partial, 2);
  assert.equal(HELPER_COSTS.reveal, 4);
  assert.equal(HELPER_COSTS.lamp, 8);

  const okHint = spendPearls({ pearls: 5 }, HELPER_COSTS.hint);
  assert.equal(okHint.ok, true);
  assert.equal(okHint.remainingPearls, 4);

  const notEnough = spendPearls({ pearls: 2 }, HELPER_COSTS.reveal);
  assert.equal(notEnough.ok, false);
  assert.equal(notEnough.remainingPearls, 2);
});

test("5. Bible complète Louis Segond 1910 (66 livres · 1 189 chapitres) et endpoint TTS HD (/api/tts)", () => {
  assert.equal(FULL_BIBLE_BOOKS.length, 66);
  assert.equal(TOTAL_BIBLE_CHAPTERS, 1189);
  assert.equal(findBibleBookById("gen").chapters, 50);
  assert.equal(findBibleBookById("psa").chapters, 150);
  assert.equal(findBibleBookById("apo").chapters, 22);

  const ttsApi = readApp("api/tts.js");
  assert.match(ttsApi, /audio\/mpeg/);
  assert.match(ttsApi, /isAllowedOrigin/);
  assert.match(ttsApi, /isBlockedUserAgent/);

  const audioSrc = readApp("src/services/audioSpeech.js");
  assert.match(audioSrc, /\/api\/tts\?q=/);
  assert.match(audioSrc, /speechWatchdogTimer/);
});

test("3. Synthèse vocale & profil : priorité aux voix françaises naturelles, vitesse bornée et lecture question + propositions", () => {
  assert.equal(DEFAULT_ACCESSIBILITY_PREFS.voiceRate, 0.92);
  assert.equal(DEFAULT_ACCESSIBILITY_PREFS.voiceURI, "");
  assert.equal(DEFAULT_ACCESSIBILITY_PREFS.autoReadQuestions, false);

  const neuralScore = scoreFrenchVoice({ name: "Microsoft Denise Online (Natural)", lang: "fr-FR", localService: false });
  const espeakScore = scoreFrenchVoice({ name: "French eSpeak", lang: "fr-FR", localService: true });
  const enScore = scoreFrenchVoice({ name: "Google US English", lang: "en-US", localService: false });
  assert.ok(neuralScore > espeakScore, "Une voix naturelle française doit être prioritaire sur eSpeak");
  assert.equal(enScore, -1);

  assert.equal(getEffectiveVoiceRate(0.2), 0.65);
  assert.equal(getEffectiveVoiceRate(2.5), 1.4);
  assert.equal(getEffectiveVoiceRate(1.1), 1.1);

  const speech = buildExerciseSpeechText({
    type: "qcm",
    titre: "La Tour de Babel",
    consigne: "Pourquoi Dieu a-t-il confondu leur langage ?",
    options: [
      { text: "Par orgueil" },
      { text: "Par manque de briques" }
    ]
  });
  assert.match(speech, /Option A : Par orgueil/);
  assert.match(speech, /Option B : Par manque de briques/);
});

test("4. UI/UX Zéro-scroll en jeu, correction débordement Ligue Céleste et réglages voix dans Profil", () => {
  const css = readApp("src/styles.css");
  assert.match(css, /\.app-shell\.viewport-locked-game\s*\{\s*height:\s*100dvh/);
  assert.match(css, /\.celestial-league-card[\s\S]*overflow:\s*hidden;/);
  assert.match(css, /\.league-actions\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);

  const profileCard = readApp("src/features/profile/PedagogicalAndAccessibilityCard.jsx");
  assert.match(profileCard, /Choix de la voix/);
  assert.match(profileCard, /Vitesse de lecture/);
  assert.match(profileCard, /Tester la voix/);

  const gamesHub = readApp("src/features/games/GamesHubView.jsx");
  assert.match(gamesHub, /handleReadActiveGameAudio/);
  assert.match(gamesHub, /Écouter/);

  const mainSrc = readApp("src/main.jsx");
  assert.match(mainSrc, /isViewportLockedGame/);
  assert.match(mainSrc, /handleUnlockStudyHint/);
  assert.match(mainSrc, /handleUsePartialHelper/);
  assert.match(mainSrc, /handleRevealFullSolution/);
});

test("6. Étoiles unifiées, déblocage progressif des 17 jeux, étoiles aléatoires Parcours, persistance et arrêt auto audio", () => {
  assert.equal(Object.keys(GAME_STAR_REQUIREMENTS).length, 17);
  assert.equal(isGameUnlockedByStars("daily", 0).unlocked, true);
  assert.equal(isGameUnlockedByStars("mystery", 0).unlocked, false);
  assert.equal(isGameUnlockedByStars("mystery", 2).unlocked, true);
  assert.equal(isGameUnlockedByStars("churchquiz", 63).unlocked, false);
  assert.equal(isGameUnlockedByStars("churchquiz", 64).unlocked, true);

  assert.equal(computeGameStarsEarned({ score: 5, total: 5 }), 3);
  assert.equal(computeGameStarsEarned({ score: 4, total: 5 }), 2);
  assert.equal(computeGameStarsEarned({ score: 3, total: 5 }), 1);
  assert.equal(computeGameStarsEarned({ score: 1, total: 5 }), 0);

  // Étoiles aléatoires sur les étapes du Parcours (pas sur toutes les étapes)
  const drop = rollParcoursStageStar({ stage: { difficulte: "debutant" }, wrongAttempts: 0, rng: () => 0.1 });
  const noDrop = rollParcoursStageStar({ stage: { difficulte: "debutant" }, wrongAttempts: 0, rng: () => 0.9 });
  const revealedNoDrop = rollParcoursStageStar({ stage: { difficulte: "expert" }, usedReveal: true, rng: () => 0.01 });
  assert.equal(drop.stars, 1);
  assert.equal(noDrop.stars, 0);
  assert.equal(revealedNoDrop.stars, 0);

  // Persistance & fusion cloud des checkpoints de jeux + starStages
  const merged = mergeGameCheckpoints(
    { berean: { index: 5, total: 15, bestStars: 2, updatedAt: 2000 } },
    { berean: { index: 2, total: 15, bestStars: 3, updatedAt: 1000 }, mystery: { index: 3, total: 12, updatedAt: 1500 } }
  );
  assert.equal(merged.berean.index, 5);
  assert.equal(merged.berean.bestStars, 3);
  assert.equal(merged.mystery.index, 3);
  assert.equal(formatCheckpointLabel(merged.berean), "Position : 6 / 15");

  const rec = reconcilePelerinData(
    { saved: { stars: 6, starStages: [1, 4], gameCheckpoints: { berean: { index: 5, total: 15, updatedAt: 2000 } } } },
    { saved: { stars: 4, starStages: [4, 7], gameCheckpoints: { mystery: { index: 2, total: 12, updatedAt: 1000 } } } }
  );
  assert.equal(rec.saved.stars, 6);
  assert.deepEqual(rec.saved.starStages.sort((a, b) => a - b), [1, 4, 7]);
  assert.equal(rec.saved.gameCheckpoints.berean.index, 5);
  assert.equal(rec.saved.gameCheckpoints.mystery.index, 2);

  // Arrêt automatique de l'audio au changement de page/jeu/étape
  const audioSrc = readApp("src/services/audioSpeech.js");
  assert.match(audioSrc, /visibilitychange/);
  assert.match(audioSrc, /hashchange/);
  const mainSrc = readApp("src/main.jsx");
  assert.match(mainSrc, /\[tab,\s*activeStageId,\s*activeGameId\]/);
});

test("7. Écran d'ouverture V2.8, déconnexion/Sortir vers Splash, page Présentation dédiée, AuthModal, motion-web & PWA", () => {
  const splashSrc = readApp("src/components/WelcomeLanding.jsx");
  assert.match(splashSrc, /Aventure Biblique Interactive/);
  assert.equal(splashSrc.includes("Louis Segond 1910 · Gratuit"), false);
  assert.match(splashSrc, /usePointerParallax/);

  const authSrc = readApp("src/components/AuthModal.jsx");
  assert.match(authSrc, /auth-modal-game-theme/);
  assert.match(authSrc, /logo-pelerinage\.svg/);

  const presSrc = readApp("src/components/GamePresentationPage.jsx");
  assert.match(presSrc, /usePointerParallax/);
  assert.match(presSrc, /useScrollReveal/);
  assert.match(presSrc, /useAnimatedCounter/);

  const mainSrc = readApp("src/main.jsx");
  assert.match(mainSrc, /handleExitToSplash/);
  assert.match(mainSrc, /tab === "Présentation"/);
  assert.match(mainSrc, /sidebar-exit-btn/);

  const manifest = JSON.parse(readApp("public/manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.ok(manifest.icons.some((i) => i.src === "/icon-192.png"));
  assert.ok(manifest.icons.some((i) => i.src === "/icon-512.png"));
  assert.ok(manifest.icons.some((i) => i.src === "/logo-pelerinage.svg"));
});

test("8. Administration CRUD des textes du Site Vitrine (Ajouter, Modifier, Supprimer + anti-XSS)", () => {
  const clean = sanitizeAppIdentity({
    vitrine: {
      splashTopBadge: "<b>Bienvenue</b> à l'Église",
      splashPlayLabel: "DÉMARRER",
      pillars: [
        { id: "p1", icone: "🕊️", titre: "Nouvelle Carte", texte: "Texte personnalisé", couleur: "emerald" }
      ],
      customBlocks: [
        { id: "b1", badge: "Annonce", titre: "Camp Jeunesse", texte: "Inscription ouverte !", target: "splash" }
      ]
    }
  });
  assert.equal(clean.vitrine.splashTopBadge, "bBienvenue/b à l'Église");
  assert.equal(clean.vitrine.splashPlayLabel, "DÉMARRER");
  assert.equal(clean.vitrine.pillars.length, 1);
  assert.equal(clean.vitrine.pillars[0].titre, "Nouvelle Carte");
  assert.equal(clean.vitrine.customBlocks.length, 1);
  assert.equal(clean.vitrine.customBlocks[0].target, "splash");

  // Suppression de tous les piliers possible (tableau vide respecté)
  const emptyPillars = sanitizeAppIdentity({ vitrine: { pillars: [], customBlocks: [] } });
  assert.equal(emptyPillars.vitrine.pillars.length, 0);
  assert.equal(emptyPillars.vitrine.splashTopBadge, DEFAULT_VITRINE_CONFIG.splashTopBadge);

  const adminSrc = readApp("src/features/admin/AdminPortalApp.jsx");
  assert.match(adminSrc, /Gestion des Textes du Site Vitrine/);
  assert.match(adminSrc, /Publier les textes du site vitrine/);
  assert.match(adminSrc, /Ajouter ce texte/);
});

