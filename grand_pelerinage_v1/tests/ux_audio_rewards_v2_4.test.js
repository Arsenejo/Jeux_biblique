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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");

function readApp(relPath) {
  return fs.readFileSync(path.join(appRoot, relPath), "utf8");
}

test("1. Récompenses & chronomètre : bonus rapidité au 1er essai, réduction sur erreurs multiples et temps écoulé sans blocage", () => {
  const stage = { id: 11, ref: "Genèse 11:1-9", titre: "Tour de Babel", recompense: { xp: 40, perles: 2 } };

  const fastPerfect = computeStageReward(stage, {
    wrongAttempts: 0,
    timeLeft: 25,
    timeLimit: 40,
    contemplativeMode: false
  });
  assert.ok(fastPerfect.xp > 40, "Un 1er essai rapide doit offrir un bonus XP");
  assert.equal(fastPerfect.speedBonusPearls, 1);
  assert.equal(fastPerfect.pearls, 3);

  const afterTwoErrors = computeStageReward(stage, {
    wrongAttempts: 2,
    timeLeft: 18,
    timeLimit: 40,
    contemplativeMode: false
  });
  assert.ok(afterTwoErrors.xp < 40 && afterTwoErrors.xp >= 10, "Les essais erronés réduisent l'XP sans descendre à 0");
  assert.equal(afterTwoErrors.speedBonusXp, 0);
  assert.equal(afterTwoErrors.pearls, 1);

  const timedOut = computeStageReward(stage, {
    wrongAttempts: 1,
    timeLeft: 0,
    timeLimit: 40,
    contemplativeMode: false
  });
  assert.equal(timedOut.timedOut, true);
  assert.ok(timedOut.xp < afterTwoErrors.xp, "Le temps écoulé réduit encore la récompense");

  const revealed = computeStageReward(stage, { usedReveal: true });
  assert.equal(revealed.pearls, 0);
  assert.equal(revealed.xp, 10);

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

  const okHint = spendPearls({ pearls: 5 }, HELPER_COSTS.hint);
  assert.equal(okHint.ok, true);
  assert.equal(okHint.remainingPearls, 4);

  const notEnough = spendPearls({ pearls: 2 }, HELPER_COSTS.reveal);
  assert.equal(notEnough.ok, false);
  assert.equal(notEnough.remainingPearls, 2);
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
