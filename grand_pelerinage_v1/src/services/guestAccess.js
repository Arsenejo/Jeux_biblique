/**
 * SERVICE DE CONTRÔLE D'ACCÈS INVITÉ (MODE DÉCOUVERTE PROGRESSIF)
 * Permet aux visiteurs non connectés de goûter immédiatement à la Parole et au jeu,
 * tout en encadrant les quotas de découverte et en les invitant avec bienveillance
 * à créer un compte gratuit (Google 1-clic ou E-mail) pour tout débloquer et conserver leurs acquis.
 *
 * Tous les quotas sont pilotables en temps réel depuis /admin (config_eglise/systeme).
 */

const GUEST_DAILY_GAMES_STORAGE_KEY = "pelerinage_guest_daily_games_v1";
const GUEST_BLESSING_DL_STORAGE_KEY = "pelerinage_guest_blessing_downloads_v1";

export const DEFAULT_GUEST_POLICY = {
  enabled: true,
  maxFreeStages: 3, // 3 premières étapes de l'Époque 1 (Les Racines)
  allowedEpochIds: [1], // Époque 1 uniquement en mode découverte
  maxDailyMiniGames: 2, // 2 parties/jour sur les mini-jeux découverte
  allowedMiniGameIds: ["mystery", "daily"], // Verset Mystère + Défi du Jour
  maxCarnetNotes: 1, // 1 note d'essai dans le Carnet spirituel
  maxLeitnerVerses: 2, // 2 versets d'essai dans le Jardin de mémorisation
  maxBlessingDownloads: 1 // 1 carte de bénédiction découverte offerte
};

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function getGuestTodayKey(now = Date.now()) {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Fusionne la politique invité par défaut avec les paramètres éventuellement publiés depuis /admin.
 */
export function resolveGuestPolicy(systemFlags = null) {
  if (!systemFlags || typeof systemFlags !== "object") {
    return { ...DEFAULT_GUEST_POLICY };
  }
  const enabled = systemFlags.guestLimitsEnabled !== false;
  return {
    enabled,
    maxFreeStages: clampInt(systemFlags.guestMaxFreeStages, 0, 20, DEFAULT_GUEST_POLICY.maxFreeStages),
    allowedEpochIds: Array.isArray(systemFlags.guestAllowedEpochIds) && systemFlags.guestAllowedEpochIds.length
      ? systemFlags.guestAllowedEpochIds.map(Number).filter(Number.isFinite)
      : [...DEFAULT_GUEST_POLICY.allowedEpochIds],
    maxDailyMiniGames: clampInt(systemFlags.guestMaxDailyMiniGames, 0, 20, DEFAULT_GUEST_POLICY.maxDailyMiniGames),
    allowedMiniGameIds: Array.isArray(systemFlags.guestAllowedMiniGameIds) && systemFlags.guestAllowedMiniGameIds.length
      ? systemFlags.guestAllowedMiniGameIds.map(String)
      : [...DEFAULT_GUEST_POLICY.allowedMiniGameIds],
    maxCarnetNotes: clampInt(systemFlags.guestMaxCarnetNotes, 0, 10, DEFAULT_GUEST_POLICY.maxCarnetNotes),
    maxLeitnerVerses: clampInt(systemFlags.guestMaxLeitnerVerses, 0, 10, DEFAULT_GUEST_POLICY.maxLeitnerVerses),
    maxBlessingDownloads: clampInt(systemFlags.guestMaxBlessingDownloads, 0, 5, DEFAULT_GUEST_POLICY.maxBlessingDownloads)
  };
}

export function getGuestDailyGamesState(todayKey = getGuestTodayKey()) {
  try {
    const raw = localStorage.getItem(GUEST_DAILY_GAMES_STORAGE_KEY);
    if (!raw) return { dateKey: todayKey, count: 0, games: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.dateKey !== todayKey) {
      return { dateKey: todayKey, count: 0, games: [] };
    }
    return {
      dateKey: todayKey,
      count: Math.max(0, Number(parsed.count) || 0),
      games: Array.isArray(parsed.games) ? parsed.games : []
    };
  } catch {
    return { dateKey: todayKey, count: 0, games: [] };
  }
}

export function recordGuestMiniGamePlay(gameId, todayKey = getGuestTodayKey()) {
  const current = getGuestDailyGamesState(todayKey);
  const next = {
    dateKey: todayKey,
    count: current.count + 1,
    games: [...current.games.slice(-19), { gameId: String(gameId || "game"), at: Date.now() }]
  };
  try {
    localStorage.setItem(GUEST_DAILY_GAMES_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getGuestBlessingDownloadsCount() {
  try {
    return Math.max(0, Number(localStorage.getItem(GUEST_BLESSING_DL_STORAGE_KEY) || "0") || 0);
  } catch {
    return 0;
  }
}

export function recordGuestBlessingDownload() {
  const next = getGuestBlessingDownloadsCount() + 1;
  try {
    localStorage.setItem(GUEST_BLESSING_DL_STORAGE_KEY, String(next));
  } catch {}
  return next;
}

/**
 * Vérifie si un visiteur peut accéder à une époque biblique (accepte l'ID "racines" ou l'index 1..7).
 */
export function canGuestAccessEpoch(epochId, isGuest, policy = DEFAULT_GUEST_POLICY) {
  if (!isGuest || !policy?.enabled) return { allowed: true };
  if (epochId === "racines") return { allowed: true };
  const allowedEpochs = policy.allowedEpochIds || DEFAULT_GUEST_POLICY.allowedEpochIds;
  if (allowedEpochs.includes(Number(epochId))) {
    return { allowed: true };
  }
  return {
    allowed: false,
    code: "epoch_locked",
    badge: "7 Époques complètes",
    title: "Débloque les 7 Époques de la Bible",
    message:
      "En mode découverte, tu peux explorer le début de l'Époque 1 (Les Racines). Crée ton compte gratuit en 1 clic pour voyager à travers l'Exode, les Rois, les Prophètes, les Évangiles et l'Apocalypse !"
  };
}

/**
 * Vérifie si un visiteur peut lancer une étape du parcours.
 * Autorise les N premières étapes de l'Époque 1 (et leur relecture si déjà faites).
 */
export function canGuestPlayStage({
  stageId,
  epochId = 1,
  stageIndexInEpoch = 0,
  completedStages = [],
  isGuest = false,
  policy = DEFAULT_GUEST_POLICY
}) {
  if (!isGuest || !policy?.enabled) return { allowed: true };

  const epochCheck = canGuestAccessEpoch(epochId, isGuest, policy);
  if (!epochCheck.allowed) return epochCheck;

  const maxFree = Math.max(0, Number(policy.maxFreeStages ?? DEFAULT_GUEST_POLICY.maxFreeStages));
  const doneSet = new Set(Array.isArray(completedStages) ? completedStages : []);

  // Rejouer une étape déjà accomplie dans la zone découverte reste permis
  if (stageIndexInEpoch < maxFree && doneSet.has(stageId)) {
    return { allowed: true };
  }

  if (stageIndexInEpoch >= maxFree || doneSet.size >= maxFree) {
    return {
      allowed: false,
      code: "stage_limit_reached",
      badge: `Limite découverte (${maxFree} étapes)`,
      title: maxFree > 0 ? `Bravo pour tes ${maxFree} premiers pas !` : "Connecte-toi pour commencer ton pèlerinage",
      message:
        maxFree > 0
          ? `Tu as atteint la limite du mode découverte (${maxFree} étapes gratuites). Connecte-toi ou crée ton compte gratuit en 1 clic pour conserver tes points déjà gagnés et poursuivre les 272 étapes !`
          : "Crée ton compte pèlerin gratuit (Google ou e-mail) pour démarrer le parcours et sauvegarder tes progrès sur tous tes appareils."
    };
  }

  return { allowed: true };
}

/**
 * Vérifie si un visiteur peut jouer à un mini-jeu V2 (jeu autorisé + quota quotidien).
 */
export function canGuestPlayMiniGame(gameId, isGuest, policy = DEFAULT_GUEST_POLICY, dailyCountOverride = null) {
  if (!isGuest || !policy?.enabled) return { allowed: true };

  const allowedGames = policy.allowedMiniGameIds || DEFAULT_GUEST_POLICY.allowedMiniGameIds;
  if (!allowedGames.includes(String(gameId))) {
    return {
      allowed: false,
      code: "game_locked",
      badge: "Jeu réservé aux membres",
      title: "Débloque les 17 Mini-Jeux Bibliques",
      message:
        "En mode découverte, tu peux essayer « Le Verset Mystère » et « Le Défi du Jour ». Crée ton compte gratuit en 1 clic pour accéder au Pack Vérité complet (Épreuve des Béréens, Bouclier de la Foi, Prophéties, Paraboles, Atlas, Grilles, Soirée d'Église) ainsi qu'à tous les autres jeux !"
    };
  }

  const maxDaily = Math.max(0, Number(policy.maxDailyMiniGames ?? DEFAULT_GUEST_POLICY.maxDailyMiniGames));
  const usedToday = dailyCountOverride !== null ? Number(dailyCountOverride) : getGuestDailyGamesState().count;

  if (usedToday >= maxDaily) {
    return {
      allowed: false,
      code: "daily_game_limit",
      badge: `Quota découverte (${usedToday}/${maxDaily} aujourd'hui)`,
      title: "Tes parties découvertes du jour sont accomplies !",
      message: `Tu as joué tes ${maxDaily} partie(s) gratuites du jour en mode invité. Crée ton compte gratuit en 1 clic pour jouer sans limite et conserver tout ton XP !`
    };
  }

  return { allowed: true, remainingToday: Math.max(0, maxDaily - usedToday) };
}

/**
 * Contrôle centralisé pour toutes les autres fonctionnalités (Arène, 66 Livres, Boutique, Fraternité, Carnet, Mémorisation, Cartes, Invitations).
 */
export function canGuestUseFeature(featureKey, isGuest, context = {}, policy = DEFAULT_GUEST_POLICY) {
  if (!isGuest || !policy?.enabled) return { allowed: true };

  switch (featureKey) {
    case "arena":
      return {
        allowed: false,
        code: "arena_locked",
        badge: "Arène de la Foi",
        title: "Entre dans l'Arène de la Foi",
        message:
          "L'Arène Infinie et le classement des défis sont réservés aux pèlerins inscrits afin de sauvegarder tes records. Crée ton compte gratuit en 1 clic !"
      };

    case "books66":
      return {
        allowed: false,
        code: "books66_locked",
        badge: "Les 66 Livres",
        title: "Maîtrise les 66 Livres de la Bible",
        message:
          "Le défi interactif des 66 Livres de l'Ancien et du Nouveau Testament est réservé aux comptes pèlerins gratuits afin de garder trace de chaque livre maîtrisé."
      };

    case "shop":
      return {
        allowed: false,
        code: "shop_locked",
        badge: "Boutique de Grâces",
        title: "Accède à la Boutique de Grâces",
        message:
          "Crée ton compte gratuit pour dépenser tes perles de vie, raviver tes lampes de foi et conserver tes récompenses sur tous tes appareils."
      };

    case "community_prayer":
    case "community_support":
    case "community_group":
    case "duel":
      return {
        allowed: false,
        code: "community_locked",
        badge: "Fraternité EEAG",
        title: "Rejoins la Fraternité des Pèlerins",
        message:
          "Pour protéger la communauté contre le spam et garantir l'unicité de ton pseudo, la publication sur le Mur de Prières, le soutien fraternel, les Groupes d'Église et les Duels nécessitent un compte gratuit."
      };

    case "invite":
      return {
        allowed: false,
        code: "invite_locked",
        badge: "Partage & Invitation",
        title: "Invite tes frères et amis",
        message:
          "Connecte-toi avec ton compte gratuit pour partager ton lien personnel d'invitation et recevoir tes bonus fraternels."
      };

    case "carnet": {
      const currentNotes = Number(context.carnetCount || 0);
      const maxNotes = Math.max(0, Number(policy.maxCarnetNotes ?? DEFAULT_GUEST_POLICY.maxCarnetNotes));
      if (currentNotes >= maxNotes) {
        return {
          allowed: false,
          code: "carnet_limit",
          badge: `Carnet découverte (${maxNotes} note)`,
          title: "Sauvegarde ton Carnet Spirituel personnel",
          message: `En mode invité, tu peux enregistrer ${maxNotes} méditation d'essai locale. Crée ton compte gratuit pour écrire de manière illimitée dans un carnet privé synchronisé sur tous tes appareils !`
        };
      }
      return { allowed: true };
    }

    case "memorization": {
      const currentVerses = Number(context.memorizedCount || 0);
      const maxVerses = Math.max(0, Number(policy.maxLeitnerVerses ?? DEFAULT_GUEST_POLICY.maxLeitnerVerses));
      if (currentVerses >= maxVerses) {
        return {
          allowed: false,
          code: "memorization_limit",
          badge: `Jardin découverte (${maxVerses} versets)`,
          title: "Développe ton Jardin de la Parole",
          message: `Tu as ancré tes ${maxVerses} versets d'essai ! Crée ton compte gratuit pour mémoriser des dizaines de versets avec la méthode en 4 étapes et des rappels synchronisés.`
        };
      }
      return { allowed: true };
    }

    case "blessing_card_download": {
      const used = context.downloadsCount !== undefined ? Number(context.downloadsCount) : getGuestBlessingDownloadsCount();
      const maxDl = Math.max(0, Number(policy.maxBlessingDownloads ?? DEFAULT_GUEST_POLICY.maxBlessingDownloads));
      if (used >= maxDl) {
        return {
          allowed: false,
          code: "blessing_limit",
          badge: `Carte découverte (${maxDl} offerte)`,
          title: "Partage des Cartes de Bénédiction HD à volonté",
          message: `Tu as utilisé ta carte de bénédiction découverte offerte. Connecte-toi gratuitement en 1 clic pour créer et partager tous les versets et thèmes HD sans limite !`
        };
      }
      return { allowed: true };
    }

    case "blessing_theme": {
      const themeIndex = Number(context.themeIndex || 0);
      if (themeIndex > 0) {
        return {
          allowed: false,
          code: "blessing_theme_locked",
          badge: "Thèmes HD",
          title: "Débloque toutes les ambiances visuelles HD",
          message:
            "En mode découverte, le premier thème est ouvert. Crée ton compte gratuit pour personnaliser tes cartes avec toutes les ambiances visuelles et dédicaces !"
        };
      }
      return { allowed: true };
    }

    case "chest":
      return {
        allowed: false,
        code: "chest_locked",
        badge: "Coffres d'Époque",
        title: "Ouvre tes Coffres de Récompense",
        message: "Connecte-toi avec un compte gratuit pour ouvrir les coffres d'époque et sécuriser tes récompenses."
      };

    default:
      return { allowed: true };
  }
}

/**
 * Résumé chiffré pour le bandeau Mode Découverte.
 */
export function getGuestDiscoverySummary({
  completedStages = [],
  isGuest = false,
  policy = DEFAULT_GUEST_POLICY,
  dailyCountOverride = null
}) {
  if (!isGuest || !policy?.enabled) return null;
  const stagesMax = Math.max(0, Number(policy.maxFreeStages ?? DEFAULT_GUEST_POLICY.maxFreeStages));
  const stagesUsed = Math.min(stagesMax, Array.isArray(completedStages) ? completedStages.length : 0);
  const gamesMaxToday = Math.max(0, Number(policy.maxDailyMiniGames ?? DEFAULT_GUEST_POLICY.maxDailyMiniGames));
  const gamesUsedToday = Math.min(
    gamesMaxToday,
    dailyCountOverride !== null ? Number(dailyCountOverride) : getGuestDailyGamesState().count
  );
  return {
    stagesUsed,
    stagesMax,
    stagesRemaining: Math.max(0, stagesMax - stagesUsed),
    gamesUsedToday,
    gamesMaxToday,
    gamesRemainingToday: Math.max(0, gamesMaxToday - gamesUsedToday)
  };
}
