/**
 * SERVICE D'ISOLATION STRICTE DES SESSIONS (INVITÉ vs PÈLERIN CONNECTÉ)
 * Garantit qu'aucune donnée personnelle (nom, XP, étapes, notifications, groupe d'église,
 * prières signalées) d'un compte connecté ne fuit jamais vers le mode invité ou un autre compte
 * sur un même appareil (téléphone familial, poste d'église, cybercafé).
 */

export const GUEST_DEFAULT_NAME = "Ami pèlerin";

export const EPHEMERAL_USER_STORAGE_KEYS = [
  "pelerinage_profile_local",
  "pelerinage_progress",
  "pelerinage_notif_inbox_v2",
  "pelerinage_notif_prefs_v2",
  "pelerinage_church_group_v2",
  "pelerinage_groupe_local",
  "pelerinage_carnet_local",
  "pelerinage_prieres_signalees",
  "pelerin_active_account",
  "pelerin_local_uuid"
];

/**
 * Calcule le nom affiché canonique et cohérent sur toute l'interface.
 * Un invité voit TOUJOURS "Ami pèlerin" (jamais le nom résiduel d'un compte déconnecté).
 * Un joueur connecté voit en priorité son pseudo validé, sinon son nom Google/Auth.
 */
export function resolveDisplayedPilgrimName({ isGuest, profileName, userDisplayName }) {
  if (isGuest) return GUEST_DEFAULT_NAME;
  const cleanProfile = String(profileName || "").trim();
  if (cleanProfile.length >= 2 && cleanProfile.toLowerCase() !== GUEST_DEFAULT_NAME.toLowerCase()) {
    return cleanProfile;
  }
  const cleanAuth = String(userDisplayName || "").trim();
  if (cleanAuth.length >= 2) return cleanAuth;
  return cleanProfile || GUEST_DEFAULT_NAME;
}

/**
 * Indique si une sauvegarde locale contient une progression invité réelle à fusionner lors de la connexion.
 */
export function hasGuestDiscoveryProgress(saved = null) {
  if (!saved || typeof saved !== "object") return false;
  const stages = Array.isArray(saved.completedStages) ? saved.completedStages.length : 0;
  const xp = Number(saved.xp) || 0;
  const pearls = Number(saved.pearls) || 0;
  const memoCount = saved.memorizationCards ? Object.keys(saved.memorizationCards).length : 0;
  return stages > 0 || xp > 0 || pearls > 0 || memoCount > 0;
}

/**
 * Persiste uniquement dans l'espace dédié à la session courante :
 * - Invité -> pelerinage_profile_local + pelerinage_progress (jamais un nom de membre)
 * - Connecté -> pelerinage_profile_<uid> UNIQUEMENT (ne pollue jamais les clés invité)
 */
export function persistSessionProfileLocal({ uid, isGuest, profilePayload, saved }) {
  try {
    if (typeof localStorage === "undefined") return;
    if (!isGuest && uid) {
      localStorage.setItem("pelerinage_profile_" + uid, JSON.stringify(profilePayload));
      return;
    }
    const safeGuestPayload = {
      ...profilePayload,
      profileName: GUEST_DEFAULT_NAME
    };
    localStorage.setItem("pelerinage_progress", JSON.stringify(saved));
    localStorage.setItem("pelerinage_profile_local", JSON.stringify(safeGuestPayload));
  } catch {}
}

/**
 * Nettoie l'ensemble des clés locales partagées lors d'une déconnexion (ou après fusion d'un invité vers un compte).
 * Préserve les préférences d'appareil non personnelles (thème nuit, accessibilité, welcomed).
 */
export function clearSharedSessionStorage({ keepGuestQuota = true } = {}) {
  try {
    if (typeof localStorage === "undefined") return;
    for (const key of EPHEMERAL_USER_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
    if (!keepGuestQuota) {
      localStorage.removeItem("pelerinage_guest_daily_games_v1");
      localStorage.removeItem("pelerinage_guest_blessing_downloads_v1");
    }
  } catch {}
}

/**
 * Assainit un profil invité résiduel issu d'une ancienne version qui aurait stocké
 * le nom (et la progression/notifications) d'un utilisateur connecté dans les clés partagées.
 * Si le nom trouvé dans `pelerinage_profile_local` correspond à un cache `pelerinage_profile_<uid>`,
 * purge intégralement les clés partagées tout en préservant le cache personnel `pelerinage_profile_<uid>`.
 */
export function sanitizeGuestLocalStorageOnBoot() {
  try {
    if (typeof localStorage === "undefined") return false;
    const raw = localStorage.getItem("pelerinage_profile_local");
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return false;
    const leakedName = String(parsed.profileName || "").trim();
    if (!leakedName || leakedName.toLowerCase() === GUEST_DEFAULT_NAME.toLowerCase()) {
      return false;
    }

    // Détecte si ce profil provient d'un compte connecté précédemment sur cet appareil
    let matchedAuthenticatedCache = false;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("pelerinage_profile_") || k === "pelerinage_profile_local") continue;
      try {
        const other = JSON.parse(localStorage.getItem(k) || "null");
        if (other && String(other.profileName || "").trim().toLowerCase() === leakedName.toLowerCase()) {
          matchedAuthenticatedCache = true;
          break;
        }
      } catch {}
    }

    if (matchedAuthenticatedCache) {
      clearSharedSessionStorage({ keepGuestQuota: true });
      return true;
    }

    localStorage.setItem(
      "pelerinage_profile_local",
      JSON.stringify({ ...parsed, profileName: GUEST_DEFAULT_NAME })
    );
    return true;
  } catch {
    return false;
  }
}
