import { rollParcoursStageStar } from "./gameProgression.js";

/** Plafonds partagés avec firestore.rules (150 XP, 5 perles, bonus 8000 / 500). */
export const XP_PER_VALIDATED_STAGE = 150;
export const PEARLS_PER_VALIDATED_STAGE = 5;
export const REVIEW_XP_BONUS = 8000;
export const REVIEW_PEARLS_BONUS = 500;
export const MAX_VALIDATED_STAGES = 400;
export const LEITNER_INTERVAL_DAYS = [0, 1, 3, 7, 30, 90];
const DAY_MS = 24 * 60 * 60 * 1000;

export function scoreCeiling(completedCount) {
  const n = Math.min(MAX_VALIDATED_STAGES, Math.max(0, Number(completedCount) || 0));
  return {
    xp: n * XP_PER_VALIDATED_STAGE + REVIEW_XP_BONUS,
    pearls: n * PEARLS_PER_VALIDATED_STAGE + REVIEW_PEARLS_BONUS
  };
}

export function clampScore(completedCount, xp, pearls) {
  const cap = scoreCeiling(completedCount);
  return {
    xp: Math.min(cap.xp, Math.max(0, Math.round(Number(xp) || 0))),
    pearls: Math.min(cap.pearls, Math.max(0, Math.round(Number(pearls) || 0)))
  };
}

export function stageVerseText(stage) {
  if (Array.isArray(stage.motsCorrects) && stage.motsCorrects.length > 0) {
    return stage.motsCorrects.join(" ");
  }
  return stage.quote || stage.titre || stage.ref;
}

export function updateDailyStreak(prev, now = Date.now()) {
  const base = prev && typeof prev === "object" ? prev : {};
  const today = Math.floor(now / DAY_MS);
  const prevDay = Number.isFinite(base.lastActiveDay) ? base.lastActiveDay : null;
  const currentStreak = Math.max(0, Number(base.streak) || 0);

  let nextStreak;
  if (prevDay === null || prevDay === today || prevDay > today) {
    nextStreak = Math.max(1, currentStreak);
  } else if (prevDay === today - 1) {
    nextStreak = currentStreak + 1;
  } else {
    nextStreak = 1;
  }

  return {
    streak: nextStreak,
    lastActiveDay: Math.max(today, prevDay || 0)
  };
}

export const HELPER_COSTS = {
  hint: 1,    // Débloquer le Conseil Biblique
  partial: 2, // Placer 1 mot / éliminer 2 faux choix / relier 1 paire
  reveal: 4,  // Révéler la bonne réponse ou le bon ordre complet
  lamp: 8     // Restaurer une lampe dans la Boutique de Grâce
};

/**
 * Calcule la récompense équilibrée d'une étape selon sa difficulté, la rapidité,
 * la précision (essais multiples) et l'utilisation éventuelle d'une révélation complète.
 */
export function computeStageReward(
  stage,
  {
    wrongAttempts = 0,
    timeLeft = null,
    timeLimit = null,
    contemplativeMode = false,
    usedReveal = false
  } = {}
) {
  const diff = String(stage?.difficulte || "debutant").toLowerCase();
  const baseXpByDiff = {
    debutant: 10,
    intermediaire: 12,
    avance: 15,
    expert: 18
  };
  const baseXp = baseXpByDiff[diff] || 12;

  if (usedReveal) {
    return {
      xp: 4,
      pearls: 0,
      speedBonusXp: 0,
      speedBonusPearls: 0,
      accuracyFactor: 0.25,
      timedOut: false,
      usedReveal: true
    };
  }

  const errors = Math.max(0, Number(wrongAttempts) || 0);
  const accuracyFactor =
    errors === 0 ? 1 : errors === 1 ? 0.7 : errors === 2 ? 0.5 : 0.35;
  const isTimed = Boolean(timeLimit && !contemplativeMode && timeLeft !== null);
  const timedOut = Boolean(isTimed && timeLeft <= 0);
  const timeFactor = timedOut ? 0.5 : 1;

  let speedBonusXp = 0;
  let speedBonusPearls = 0;
  if (isTimed && !timedOut && errors === 0) {
    if (timeLeft >= timeLimit * 0.5) {
      speedBonusXp = 5;
      if (diff === "avance" || diff === "expert") {
        speedBonusPearls = 1;
      }
    } else if (timeLeft > 0) {
      speedBonusXp = 2;
    }
  }

  const xp = Math.max(5, Math.round(baseXp * accuracyFactor * timeFactor) + speedBonusXp);
  // 1 Perle seulement si validé sans erreur et dans le temps imparti (+1 bonus sur Avancé/Expert rapide)
  const basePearlsEarned = errors === 0 && !timedOut ? 1 : 0;
  const pearls = Math.min(PEARLS_PER_VALIDATED_STAGE, basePearlsEarned + speedBonusPearls);

  return {
    xp,
    pearls,
    speedBonusXp,
    speedBonusPearls,
    accuracyFactor,
    timedOut,
    usedReveal: false
  };
}

/**
 * Dépense des Perles de vie (💎) pour activer une aide biblique (conseil, indice partiel, révélation).
 */
export function spendPearls(prev, cost = 1) {
  const base = prev && typeof prev === "object" ? prev : {};
  const needed = Math.max(0, Math.round(Number(cost) || 0));
  const current = Math.max(0, Number(base.pearls) || 0);
  if (current < needed) {
    return {
      ok: false,
      saved: base,
      remainingPearls: current,
      error: `Il te faut ${needed} 💎 Perle(s) (tu en as ${current} 💎). Gagne des Perles en réussissant des étapes ou des mini-jeux !`
    };
  }
  const remainingPearls = current - needed;
  return {
    ok: true,
    saved: { ...base, pearls: remainingPearls },
    remainingPearls
  };
}

export function awardStageCompletion(prev, stage, now = Date.now(), epochId = "", perf = null) {
  const base = prev && typeof prev === "object" ? prev : {};
  const completed = Array.isArray(base.completedStages) ? base.completedStages : [];
  if (completed.includes(stage.id)) {
    return { saved: base, gainedXp: 0, gainedPearls: 0, gainedStars: 0, alreadyDone: true, breakdown: null };
  }

  const breakdown = perf ? computeStageReward(stage, perf) : null;
  const gainedXp = breakdown ? breakdown.xp : (stage.recompense?.xp || 12);
  const gainedPearls = breakdown ? breakdown.pearls : (stage.recompense?.perles || 1);
  const prevStarStages = Array.isArray(base.starStages) ? base.starStages : [];
  const starRoll = rollParcoursStageStar({
    stage,
    wrongAttempts: perf?.wrongAttempts || 0,
    usedReveal: Boolean(perf?.usedReveal),
    alreadyEarnedStageStar: prevStarStages.includes(stage.id),
    rng: perf?.rng
  });
  const gainedStars = starRoll.stars;
  const nextStarStages = gainedStars > 0 ? [...prevStarStages, stage.id] : prevStarStages;
  const nextCompleted = [...completed, stage.id];
  const cards = { ...(base.leitnerCards || {}) };
  const existing = cards[stage.ref];
  const nextBox = existing ? Math.min(5, (existing.box || 1) + 1) : 1;
  cards[stage.ref] = {
    ref: stage.ref,
    titre: stage.titre,
    texte: stageVerseText(stage),
    box: nextBox,
    stageId: stage.id,
    epochId: stage.epoch || epochId,
    lastReviewed: now,
    nextReview: now + (LEITNER_INTERVAL_DAYS[nextBox] || 1) * DAY_MS
  };

  const capped = clampScore(nextCompleted.length, (base.xp || 0) + gainedXp, (base.pearls || 0) + gainedPearls);
  const streakUpdate = updateDailyStreak(base, now);
  return {
    saved: {
      ...base,
      completedStages: nextCompleted,
      xp: capped.xp,
      pearls: capped.pearls,
      stars: (Number(base.stars) || 0) + gainedStars,
      starStages: nextStarStages,
      streak: streakUpdate.streak,
      lastActiveDay: streakUpdate.lastActiveDay,
      leitnerCards: cards
    },
    gainedXp,
    gainedPearls,
    gainedStars,
    alreadyDone: false,
    breakdown
  };
}

export function dueLeitnerCards(cards, now = Date.now()) {
  if (!cards || typeof cards !== "object" || Array.isArray(cards)) return [];
  return Object.values(cards).filter((card) => card && card.ref && (!card.nextReview || card.nextReview <= now));
}

export function reviewLeitnerCard(prev, cardRef, isSuccess, now = Date.now()) {
  const base = prev && typeof prev === "object" ? prev : {};
  const cards = { ...(base.leitnerCards || {}) };
  const card = cards[cardRef];
  if (!card) return { saved: base, awarded: false, waiting: false };
  if (card.nextReview && card.nextReview > now) {
    return { saved: base, awarded: false, waiting: true };
  }

  const newBox = isSuccess ? Math.min(5, (card.box || 1) + 1) : 1;
  cards[cardRef] = {
    ...card,
    box: newBox,
    lastReviewed: now,
    nextReview: now + (LEITNER_INTERVAL_DAYS[newBox] || 1) * DAY_MS
  };

  const gainedXp = isSuccess ? 15 : 0;
  const gainedPearls = isSuccess ? 1 : 0;
  const completedCount = Array.isArray(base.completedStages) ? base.completedStages.length : 0;
  const capped = clampScore(completedCount, (base.xp || 0) + gainedXp, (base.pearls || 0) + gainedPearls);
  const streakUpdate = isSuccess ? updateDailyStreak(base, now) : {};
  return {
    saved: { ...base, ...streakUpdate, xp: capped.xp, pearls: capped.pearls, leitnerCards: cards },
    awarded: gainedXp > 0,
    waiting: false,
    newBox
  };
}

import { loadAccessibilityPrefs } from "./accessibilitySettings.js";

export function motionAllowed() {
  if (loadAccessibilityPrefs().reducedMotion) return false;
  if (typeof window === "undefined" || !window.matchMedia) return true;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
