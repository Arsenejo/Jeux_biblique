/**
 * SERVICE D'IDENTITÉ DE L'APPLICATION, LOGO & LOCALISATION (GOOGLE MAPS)
 * Piloté depuis /admin (Paramètres) et synchronisé en temps réel dans Firestore (config_eglise/identite)
 * pour tous les utilisateurs (barre latérale, fiche Église & Map, accueil de présentation, cartes).
 */

export const APP_IDENTITY_STORAGE_KEY = "pelerinage_app_identity_v1";

export const DEFAULT_VITRINE_PILLARS = [
  {
    id: "pillar-sentier",
    icone: "🧭",
    titre: "Le Sentier des 7 Époques",
    texte: "De la Genèse à l'Apocalypse, progresse pas à pas à travers 272 étapes variées (ordre des mots, QCM, texte à trous, vrai/faux, paires et « Qui a dit ? ») avec méditation biblique après chaque victoire.",
    couleur: "sky"
  },
  {
    id: "pillar-jeux",
    icone: "🎮",
    titre: "17 Jeux à débloquer par Étoiles",
    texte: "Commence par le Défi du Jour puis débloque progressivement l'Épreuve des Béréens, le Bouclier de la Foi, l'Atlas du Pèlerin, les Paraboles, les Grilles et la Soirée d'Église en équipes. Ta position est sauvegardée automatiquement !",
    couleur: "emerald"
  },
  {
    id: "pillar-bible",
    icone: "📖",
    titre: "Bible Complète & Voix Audio HD",
    texte: "Lis ou écoute les 66 livres et 1 189 chapitres (Louis Segond 1910), règle la voix et la vitesse de lecture dans ton Profil, et garde tes prières dans un carnet strictement personnel.",
    couleur: "gold"
  },
  {
    id: "pillar-fraternite",
    icone: "🤝",
    titre: "Fraternité & Mode Hors-Ligne",
    texte: "Installe l'application sur téléphone ou ordinateur (PWA), prie avec la communauté sur le Mur Fraternel, partage des cartes de bénédiction et joue même sans connexion.",
    couleur: "rose"
  }
];

export const DEFAULT_VITRINE_CONFIG = {
  splashTopBadge: "Aventure Biblique Interactive",
  splashSubtitle: "de la Bible · 272 étapes & 17 jeux",
  splashPlayLabel: "JOUER",
  splashContinueLabel: "CONTINUER L'AVENTURE",
  splashLoginLabel: "Se connecter / Créer un compte",
  showSplashVerse: true,
  presBadge: "Présentation officielle",
  presTagline: "Un voyage vivant, joyeux et interactif pour découvrir, méditer et enraciner la Parole de Dieu au quotidien — en solo, en famille ou à l'église.",
  presSectionTitle: "Quatre espaces complémentaires pour grandir dans la foi",
  presRewardsTitle: "Comment fonctionnent les récompenses ?",
  pillars: DEFAULT_VITRINE_PILLARS,
  customBlocks: []
};

export const DEFAULT_APP_IDENTITY = {
  appName: "Le Grand Pèlerinage",
  appSubtitle: "de la Bible",
  logoUrl: "",
  churchName: "Église Évangélique Assemblée de la Grâce",
  churchOwnerLabel: "Propriété de l'",
  cityCountry: "Issia · Côte d'Ivoire",
  address: "Issia, Haut-Sassandra, Côte d'Ivoire",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Issia%2C+C%C3%B4te+d%27Ivoire",
  latitude: "6.4922",
  longitude: "-6.5856",
  serviceTimes: "Dimanche : 08h30 (Culte) · Mercredi : 18h30 (Étude biblique & Prière)",
  phone: "",
  email: "",
  websiteUrl: "",
  mottoVerse: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
  mottoRef: "Psaume 119:105",
  aboutDescription: "Œuvre chrétienne dédiée à l'édification de la foi et à l'enracinement dans la Parole de Dieu (Louis Segond 1910).",
  vitrine: DEFAULT_VITRINE_CONFIG,
  updatedAt: 0
};

const MAX_DATA_IMAGE_CHARS = 220000; // ~160 Ko max en base64 pour Firestore

function sanitizePlainText(value, maxLen = 140, fallback = "") {
  const clean = String(value ?? "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
  return clean || fallback;
}

export function sanitizeSafeUrl(raw, { allowDataImage = false } = {}) {
  const val = String(raw ?? "").trim();
  if (!val) return "";

  if (allowDataImage) {
    // Autorise uniquement les images raster compressées (jamais SVG pour éviter tout script embarqué)
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val) && val.length <= MAX_DATA_IMAGE_CHARS) {
      return val;
    }
  }

  try {
    const parsed = new URL(val);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {}
  return "";
}

export function sanitizeCoordinate(raw, min, max) {
  const str = String(raw ?? "").trim().replace(",", ".");
  if (!str) return "";
  const num = Number(str);
  if (!Number.isFinite(num) || num < min || num > max) return "";
  return String(Math.round(num * 1000000) / 1000000);
}

export function sanitizeEmailField(raw) {
  const clean = String(raw ?? "").trim().slice(0, 120);
  if (!clean) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean : "";
}

export function sanitizeVitrineConfig(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const validColors = new Set(["sky", "emerald", "gold", "rose"]);
  const hasCustomPillars = Array.isArray(src.pillars);
  const pillars = hasCustomPillars
    ? src.pillars
        .filter((p) => p && typeof p === "object")
        .slice(0, 12)
        .map((p, idx) => ({
          id: sanitizePlainText(p.id, 40, `pillar-${idx + 1}`),
          icone: sanitizePlainText(p.icone, 8, "✨"),
          titre: sanitizePlainText(p.titre, 80, "Nouvelle section"),
          texte: sanitizePlainText(p.texte, 360, ""),
          couleur: validColors.has(p.couleur) ? p.couleur : "sky"
        }))
        .filter((p) => p.titre || p.texte)
    : DEFAULT_VITRINE_PILLARS;

  const customBlocks = Array.isArray(src.customBlocks)
    ? src.customBlocks
        .filter((b) => b && typeof b === "object")
        .slice(0, 12)
        .map((b, idx) => ({
          id: sanitizePlainText(b.id, 40, `block-${idx + 1}`),
          badge: sanitizePlainText(b.badge, 50, ""),
          titre: sanitizePlainText(b.titre, 100, ""),
          texte: sanitizePlainText(b.texte, 420, ""),
          target: b.target === "splash" ? "splash" : "presentation"
        }))
        .filter((b) => b.titre || b.texte)
    : [];

  return {
    splashTopBadge: sanitizePlainText(src.splashTopBadge, 60, DEFAULT_VITRINE_CONFIG.splashTopBadge),
    splashSubtitle: sanitizePlainText(src.splashSubtitle, 90, DEFAULT_VITRINE_CONFIG.splashSubtitle),
    splashPlayLabel: sanitizePlainText(src.splashPlayLabel, 36, DEFAULT_VITRINE_CONFIG.splashPlayLabel),
    splashContinueLabel: sanitizePlainText(src.splashContinueLabel, 40, DEFAULT_VITRINE_CONFIG.splashContinueLabel),
    splashLoginLabel: sanitizePlainText(src.splashLoginLabel, 50, DEFAULT_VITRINE_CONFIG.splashLoginLabel),
    showSplashVerse: src.showSplashVerse !== false,
    presBadge: sanitizePlainText(src.presBadge, 60, DEFAULT_VITRINE_CONFIG.presBadge),
    presTagline: sanitizePlainText(src.presTagline, 320, DEFAULT_VITRINE_CONFIG.presTagline),
    presSectionTitle: sanitizePlainText(src.presSectionTitle, 110, DEFAULT_VITRINE_CONFIG.presSectionTitle),
    presRewardsTitle: sanitizePlainText(src.presRewardsTitle, 110, DEFAULT_VITRINE_CONFIG.presRewardsTitle),
    pillars,
    customBlocks
  };
}

export function sanitizeAppIdentity(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    appName: sanitizePlainText(src.appName, 60, DEFAULT_APP_IDENTITY.appName),
    appSubtitle: sanitizePlainText(src.appSubtitle, 60, DEFAULT_APP_IDENTITY.appSubtitle),
    logoUrl: sanitizeSafeUrl(src.logoUrl, { allowDataImage: true }),
    churchName: sanitizePlainText(src.churchName, 100, DEFAULT_APP_IDENTITY.churchName),
    churchOwnerLabel: sanitizePlainText(src.churchOwnerLabel, 40, DEFAULT_APP_IDENTITY.churchOwnerLabel),
    cityCountry: sanitizePlainText(src.cityCountry, 80, DEFAULT_APP_IDENTITY.cityCountry),
    address: sanitizePlainText(src.address, 180, ""),
    mapUrl: sanitizeSafeUrl(src.mapUrl, { allowDataImage: false }),
    latitude: sanitizeCoordinate(src.latitude, -90, 90),
    longitude: sanitizeCoordinate(src.longitude, -180, 180),
    serviceTimes: sanitizePlainText(src.serviceTimes, 220, ""),
    phone: sanitizePlainText(src.phone, 40, ""),
    email: sanitizeEmailField(src.email),
    websiteUrl: sanitizeSafeUrl(src.websiteUrl, { allowDataImage: false }),
    mottoVerse: sanitizePlainText(src.mottoVerse, 200, DEFAULT_APP_IDENTITY.mottoVerse),
    mottoRef: sanitizePlainText(src.mottoRef, 60, DEFAULT_APP_IDENTITY.mottoRef),
    aboutDescription: sanitizePlainText(src.aboutDescription, 280, DEFAULT_APP_IDENTITY.aboutDescription),
    vitrine: sanitizeVitrineConfig(src.vitrine),
    updatedAt: Number(src.updatedAt) || 0
  };
}

/**
 * Construit une URL d'intégration Google Maps 100 % sûre (domaine maps.google.com uniquement).
 */
export function buildGoogleMapsEmbedUrl(identity = DEFAULT_APP_IDENTITY) {
  const safe = sanitizeAppIdentity(identity);
  if (safe.latitude && safe.longitude) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(`${safe.latitude},${safe.longitude}`)}&z=15&output=embed`;
  }
  const query = safe.address || `${safe.churchName}, ${safe.cityCountry}`;
  if (!query.trim()) return "";
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed`;
}

/**
 * Construit le lien externe Google Maps pour ouvrir l'itinéraire sur mobile/ordinateur.
 */
export function buildGoogleMapsDirectionsUrl(identity = DEFAULT_APP_IDENTITY) {
  const safe = sanitizeAppIdentity(identity);
  if (safe.mapUrl) return safe.mapUrl;
  if (safe.latitude && safe.longitude) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${safe.latitude},${safe.longitude}`)}`;
  }
  const query = safe.address || `${safe.churchName}, ${safe.cityCountry}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Compresse un fichier logo (PNG/JPG/WebP) côté navigateur en data URL compacte (<= 192x192)
 * pour un stockage rapide dans Firestore sans dépendance externe.
 */
export function compressLogoFileToDataUrl(file, maxSizePx = 192) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpeg|jpg|webp)$/i.test(file.type || "")) {
      reject(new Error("Format non supporté. Utilise une image PNG, JPG ou WebP."));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error("L'image dépasse 4 Mo. Choisis un fichier plus léger."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire le fichier image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Fichier image invalide."));
      img.onload = () => {
        const scale = Math.min(1, maxSizePx / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxSizePx) * scale));
        const h = Math.max(1, Math.round((img.height || maxSizePx) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL("image/webp", 0.86);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/png");
        }
        if (dataUrl.length > MAX_DATA_IMAGE_CHARS) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        }
        if (dataUrl.length > MAX_DATA_IMAGE_CHARS) {
          reject(new Error("Logo trop volumineux même compressé. Utilise une image plus simple ou une URL HTTPS."));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

