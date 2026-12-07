/**
 * Progression unifiée des Jeux & Étoiles (V2.6)
 * - Déblocage progressif des 17 jeux par nombre d'étoiles (⭐)
 * - Méthodes d'obtention des étoiles : dans les Jeux (précision/victoire) + aléatoire dans le Parcours
 * - Checkpoints persistants par jeu pour reprendre exactement où le joueur s'était arrêté
 */

export const GAME_STAR_REQUIREMENTS = {
  daily: 0,       // Jeu 1 — Ouvert dès le départ
  mystery: 2,     // Jeu 2
  berean: 4,      // Jeu 3
  prophecy: 7,    // Jeu 4
  whosaid: 10,    // Jeu 5
  shield: 13,     // Jeu 6
  parables: 16,   // Jeu 7
  atlas: 20,      // Jeu 8
  wordgrid: 24,   // Jeu 9
  whoami: 28,     // Jeu 10
  chrono: 32,     // Jeu 11
  pairs: 36,      // Jeu 12
  treasure: 41,   // Jeu 13
  listen: 46,     // Jeu 14
  characters: 52, // Jeu 15
  duel: 58,       // Jeu 16
  churchquiz: 64  // Jeu 17
};

export function getRequiredStarsForGame(gameId) {
  return Object.prototype.hasOwnProperty.call(GAME_STAR_REQUIREMENTS, gameId)
    ? GAME_STAR_REQUIREMENTS[gameId]
    : 0;
}

export function isGameUnlockedByStars(gameId, totalStars = 0) {
  const stars = Math.max(0, Math.floor(Number(totalStars) || 0));
  const requiredStars = getRequiredStarsForGame(gameId);
  const unlocked = stars >= requiredStars;
  return {
    unlocked,
    requiredStars,
    currentStars: stars,
    missingStars: Math.max(0, requiredStars - stars)
  };
}

/**
 * Retourne le prochain jeu encore verrouillé pour afficher une barre d'objectif motivante.
 */
export function getNextLockedGame(catalog = [], totalStars = 0) {
  const stars = Math.max(0, Math.floor(Number(totalStars) || 0));
  const locked = catalog
    .map((g) => ({ ...g, requiredStars: getRequiredStarsForGame(g.id) }))
    .filter((g) => g.requiredStars > stars)
    .sort((a, b) => a.requiredStars - b.requiredStars);
  return locked[0] || null;
}

/**
 * Calcule le nombre d'étoiles gagnées sur une manche ou partie de jeu (0 à 3 ⭐).
 */
export function computeGameStarsEarned({ score = null, total = null, rawStars = null } = {}) {
  if (score !== null && total !== null && Number(total) > 0) {
    const ratio = Math.max(0, Math.min(1, Number(score) / Number(total)));
    if (ratio >= 0.9) return 3;
    if (ratio >= 0.7) return 2;
    if (ratio >= 0.5) return 1;
    return 0;
  }
  const n = Math.round(Number(rawStars) || 0);
  if (n <= 0) return 1;
  return Math.min(3, Math.max(1, n));
}

/**
 * Tirage aléatoire d'étoile(s) bonus lors de la réussite d'une étape du Parcours.
 * - Pas sur toutes les étapes (~40% sans erreur, ~20% avec 1 erreur, 0% si 2+ erreurs ou solution révélée)
 * - 1 fois maximum par étape (suivi via starStages)
 * - Les étoiles obtenues servent à débloquer les jeux !
 */
export function rollParcoursStageStar({
  stage = null,
  wrongAttempts = 0,
  usedReveal = false,
  alreadyEarnedStageStar = false,
  rng = Math.random
} = {}) {
  if (usedReveal || alreadyEarnedStageStar) {
    return { stars: 0, luckyDrop: false };
  }
  const errors = Math.max(0, Number(wrongAttempts) || 0);
  if (errors >= 2) {
    return { stars: 0, luckyDrop: false };
  }
  const dropChance = errors === 0 ? 0.42 : 0.2;
  const roll = typeof rng === "function" ? rng() : Math.random();
  if (roll >= dropChance) {
    return { stars: 0, luckyDrop: false };
  }

  const diff = String(stage?.difficulte || "debutant").toLowerCase();
  let stars = 1;
  if (errors === 0 && (diff === "avance" || diff === "expert")) {
    const bonusRoll = typeof rng === "function" ? rng() : Math.random();
    if (bonusRoll < 0.25) {
      stars = 2;
    }
  }
  return { stars, luckyDrop: true };
}

/**
 * Fusionne deux dictionnaires de checkpoints de jeux (local + cloud) sans perte.
 */
export function mergeGameCheckpoints(localCp = {}, cloudCp = {}) {
  const lObj = localCp && typeof localCp === "object" && !Array.isArray(localCp) ? localCp : {};
  const cObj = cloudCp && typeof cloudCp === "object" && !Array.isArray(cloudCp) ? cloudCp : {};
  const merged = {};
  const keys = new Set([...Object.keys(cObj), ...Object.keys(lObj)]);
  keys.forEach((gameId) => {
    const l = lObj[gameId];
    const c = cObj[gameId];
    if (l && c) {
      const pick = (Number(l.updatedAt) || 0) >= (Number(c.updatedAt) || 0) ? l : c;
      merged[gameId] = {
        ...pick,
        bestStars: Math.max(Number(l.bestStars) || 0, Number(c.bestStars) || 0),
        updatedAt: Math.max(Number(l.updatedAt) || 0, Number(c.updatedAt) || 0)
      };
    } else if (l || c) {
      merged[gameId] = { ...(l || c) };
    }
  });
  return merged;
}

/**
 * Libellé lisible du point de reprise sur la carte d'un jeu.
 */
export function formatCheckpointLabel(cp) {
  if (!cp || typeof cp !== "object") return "";
  const idx = Math.max(0, Number(cp.index) || 0);
  const total = Math.max(0, Number(cp.total) || 0);
  if (total > 0) {
    return `Position : ${Math.min(total, idx + 1)} / ${total}`;
  }
  if (idx > 0) {
    return `Reprise : n°${idx + 1}`;
  }
  return "";
}
