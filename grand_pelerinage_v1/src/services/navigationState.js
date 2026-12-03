/**
 * SERVICE DE PERSISTANCE DE NAVIGATION (URL HASH + SESSIONSTORAGE)
 * Permet de rester exactement sur la page / le mini-jeu en cours lors d'une actualisation (F5)
 * et d'utiliser les boutons Précédent / Suivant du navigateur sans casser le mode hors-ligne PWA.
 */

const NAV_STORAGE_KEY = "pelerinage_nav_route_v1";

export const TAB_TO_SLUG = {
  Accueil: "accueil",
  Parcours: "parcours",
  Jeux: "jeux",
  Bible: "bible",
  Profil: "profil",
  Fraternité: "fraternite"
};

export const SLUG_TO_TAB = {
  accueil: "Accueil",
  parcours: "Parcours",
  jeux: "Jeux",
  bible: "Bible",
  profil: "Profil",
  fraternite: "Fraternité"
};

export const VALID_GAME_IDS = new Set([
  "hub",
  "daily",
  "mystery",
  "berean",
  "prophecy",
  "whosaid",
  "shield",
  "parables",
  "atlas",
  "wordgrid",
  "churchquiz",
  "whoami",
  "chrono",
  "pairs",
  "treasure",
  "listen",
  "duel",
  "characters"
]);

export function parseRouteHash(rawHash = "") {
  const cleaned = String(rawHash || "")
    .replace(/^#\/?/, "")
    .trim()
    .toLowerCase();
  if (!cleaned) return null;
  const [tabSlug, subSlug] = cleaned.split("/");
  const tab = SLUG_TO_TAB[tabSlug];
  if (!tab) return null;
  const gameId = tab === "Jeux" && subSlug && VALID_GAME_IDS.has(subSlug) ? subSlug : "hub";
  return { tab, gameId };
}

export function buildRouteHash({ tab = "Accueil", gameId = "hub" } = {}) {
  const safeTab = TAB_TO_SLUG[tab] ? tab : tab === "Exercice" ? "Parcours" : "Accueil";
  const slug = TAB_TO_SLUG[safeTab] || "accueil";
  if (safeTab === "Jeux" && gameId && gameId !== "hub" && VALID_GAME_IDS.has(gameId)) {
    return `#${slug}/${gameId}`;
  }
  return `#${slug}`;
}

export function loadInitialRoute() {
  try {
    if (typeof window !== "undefined") {
      const fromHash = parseRouteHash(window.location.hash);
      if (fromHash) return fromHash;
    }
    if (typeof sessionStorage !== "undefined") {
      const raw = sessionStorage.getItem(NAV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && TAB_TO_SLUG[parsed.tab]) {
          return {
            tab: parsed.tab,
            gameId: parsed.tab === "Jeux" && VALID_GAME_IDS.has(parsed.gameId) ? parsed.gameId : "hub"
          };
        }
      }
    }
  } catch {}
  return { tab: "Accueil", gameId: "hub" };
}

export function syncRouteToBrowser({ tab = "Accueil", gameId = "hub", replace = false } = {}) {
  const safeTab = TAB_TO_SLUG[tab] ? tab : tab === "Exercice" ? "Parcours" : "Accueil";
  const safeGameId = safeTab === "Jeux" && VALID_GAME_IDS.has(gameId) ? gameId : "hub";
  const targetHash = buildRouteHash({ tab: safeTab, gameId: safeGameId });

  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(NAV_STORAGE_KEY, JSON.stringify({ tab: safeTab, gameId: safeGameId }));
    }
  } catch {}

  try {
    if (typeof window !== "undefined" && window.location.hash !== targetHash) {
      const base = `${window.location.pathname}${window.location.search}`;
      if (replace && typeof window.history?.replaceState === "function") {
        window.history.replaceState(null, "", `${base}${targetHash}`);
      } else if (typeof window.history?.pushState === "function") {
        window.history.pushState(null, "", `${base}${targetHash}`);
      } else {
        window.location.hash = targetHash;
      }
    }
  } catch {}
}

export function clearSavedNavigationRoute() {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.removeItem(NAV_STORAGE_KEY);
    }
  } catch {}
  syncRouteToBrowser({ tab: "Accueil", gameId: "hub", replace: true });
}
