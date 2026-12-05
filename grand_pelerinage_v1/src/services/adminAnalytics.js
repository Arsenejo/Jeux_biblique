/**
 * PORTAIL D'ADMINISTRATION COMPLET (12 PILIERS) — /admin
 * Église Évangélique Assemblée de la Grâce, Issia (Côte d'Ivoire)
 *
 * Confidentialité & Sécurité :
 *  - Authentification stricte via Firebase Auth (aucun mot de passe ni empreinte dans le bundle client)
 *    + contrôle Firestore serveur `isSuperAdmin()` / `isAdmin()` et RBAC par rôle.
 *  - Zéro accès aux notes privées du Carnet Spirituel (/pelerins/{uid}/carnet).
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp
} from "firebase/firestore";
import {
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut
} from "firebase/auth";
import { getFirebaseServices, loginWithGoogle } from "./firebase.js";
import { BIBLE_66_BOOKS } from "../data/bible66Books.js";
import {
  APP_IDENTITY_STORAGE_KEY,
  DEFAULT_APP_IDENTITY,
  sanitizeAppIdentity
} from "./appIdentity.js";

export const SUPER_ADMIN_EMAIL = "koffiayawin@gmail.com";

export const ADMIN_ROLE_TABS = {
  super_admin: [
    "analytics",
    "announcements",
    "campaigns",
    "games",
    "blessings",
    "cms",
    "moderation",
    "users",
    "groups",
    "broadcast",
    "rbac",
    "system"
  ],
  enseignant: [
    "analytics",
    "announcements",
    "campaigns",
    "games",
    "blessings",
    "cms",
    "groups"
  ],
  moderateur: [
    "analytics",
    "announcements",
    "moderation",
    "users",
    "groups",
    "broadcast"
  ]
};

export function getAllowedAdminTabs(role = "") {
  return ADMIN_ROLE_TABS[role] || [];
}

export const ADMIN_SESSION_KEY = "pelerinage_admin_session_v2";
export const ADMIN_RATE_LIMIT_KEY = "pelerinage_admin_attempts_v2";
export const LOCAL_ANNOUNCEMENTS_KEY = "pelerinage_annonces_eglise";
export const WEEKLY_SPIRITUAL_KEY = "pelerinage_admin_weekly_v2";
export const CAMPAIGNS_STORAGE_KEY = "pelerinage_admin_campaigns_v2";
export const CUSTOM_BIBLE_CMS_KEY = "pelerinage_custom_bible_cms_v2";
export const DYNAMIC_BLACKLIST_KEY = "pelerinage_admin_blacklist_v2";
export const ADMIN_TEAM_KEY = "pelerinage_admin_team_v2";
export const ADMIN_AUDIT_LOGS_KEY = "pelerinage_admin_audit_logs_v2";
export const SYSTEM_FLAGS_KEY = "pelerinage_admin_system_flags_v2";
export const GLOBAL_BROADCASTS_KEY = "pelerinage_admin_broadcasts_v2";
export const BLESSINGS_ADMIN_KEY = "pelerinage_admin_blessings_v2";
export const GAMES_ADMIN_CONFIG_KEY = "pelerinage_admin_games_cfg_v2";
export const ACCOUNT_STATUSES_KEY = "pelerinage_admin_account_statuses_v1";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000;

let inMemoryAttemptLog = [];

function normalizeStr(s = "") {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function readJsonStore(key, fallback) {
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStore(key, value) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {}
  return value;
}

export function isRouteAdmin(pathname = "") {
  const clean = String(pathname || "").replace(/\/+$/, "").toLowerCase();
  return clean === "/admin" || clean.startsWith("/admin/") || clean === "/admin.html";
}

function getRecentFailedAttempts(now = Date.now()) {
  const stored = readJsonStore(ADMIN_RATE_LIMIT_KEY, null);
  const arr = Array.isArray(stored) ? stored : inMemoryAttemptLog;
  return arr.filter((ts) => now - ts < LOCKOUT_WINDOW_MS);
}

function recordFailedAttempt(now = Date.now()) {
  const next = [...getRecentFailedAttempts(now), now];
  inMemoryAttemptLog = next;
  writeJsonStore(ADMIN_RATE_LIMIT_KEY, next);
  return next.length;
}

export function resetAdminRateLimitForTests() {
  inMemoryAttemptLog = [];
  writeJsonStore(ADMIN_RATE_LIMIT_KEY, []);
}

export function loadAdminSession(now = Date.now()) {
  const raw =
    (typeof sessionStorage !== "undefined" && sessionStorage.getItem(ADMIN_SESSION_KEY)) ||
    null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !parsed.email ||
      !parsed.uid ||
      !parsed.cloudConnected ||
      !ADMIN_ROLE_TABS[parsed.role] ||
      (parsed.expiresAt && parsed.expiresAt < now)
    ) {
      logoutAdminSession();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function logoutAdminSession() {
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(ADMIN_SESSION_KEY);
    if (typeof localStorage !== "undefined") {
      [
        ADMIN_SESSION_KEY,
        ADMIN_AUDIT_LOGS_KEY,
        ADMIN_TEAM_KEY,
        ACCOUNT_STATUSES_KEY
      ].forEach((k) => localStorage.removeItem(k));
    }
  } catch {}
  const { auth } = getFirebaseServices();
  if (auth?.currentUser) {
    try {
      await signOut(auth);
    } catch {}
  }
}

export async function resendAdminVerificationEmail() {
  const { auth } = getFirebaseServices();
  if (!auth?.currentUser) {
    return { ok: false, error: "Aucune session Firebase active." };
  }
  if (auth.currentUser.emailVerified) {
    return { ok: true, alreadyVerified: true };
  }
  try {
    await sendEmailVerification(auth.currentUser);
    return { ok: true };
  } catch {
    return { ok: false, error: "Impossible d'envoyer l'e-mail de vérification maintenant. Réessayez dans quelques instants." };
  }
}

/**
 * Vérifie si l'utilisateur Firebase courant possède un rôle administrateur autorisé.
 */
export async function resolveFirebaseAdminRole(firebaseUser, dbOverride = null) {
  if (!firebaseUser || !firebaseUser.uid) return null;
  const email = String(firebaseUser.email || "").trim().toLowerCase();
  if (email && email === SUPER_ADMIN_EMAIL && firebaseUser.emailVerified === true) {
    return "super_admin";
  }
  const db = dbOverride || getFirebaseServices().db;
  if (db) {
    try {
      const teamSnap = await getDoc(doc(db, "admins_eglise", firebaseUser.uid));
      if (teamSnap.exists()) {
        const role = teamSnap.data()?.role;
        if (ADMIN_ROLE_TABS[role]) return role;
      }
    } catch {}
  }
  return null;
}

/**
 * Authentification stricte du portail /admin via Firebase Auth uniquement.
 * Aucun hash client, aucun mot de passe en dur et aucun repli hors-ligne falsifiable.
 */
export async function verifyAdminCredentials(email = "", password = "", now = Date.now(), deps = {}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPass = String(password || "");
  if (!cleanEmail || !rawPass) {
    return { ok: false, error: "Veuillez renseigner votre adresse e-mail et votre mot de passe." };
  }

  const recentFails = getRecentFailedAttempts(now);
  if (recentFails.length >= MAX_FAILED_ATTEMPTS) {
    return {
      ok: false,
      rateLimited: true,
      error: "Trop de tentatives échouées. Veuillez patienter 5 minutes avant de réessayer."
    };
  }

  const { auth, db } = getFirebaseServices();
  const signInFn = deps.signInFn || (auth ? (e, p) => signInWithEmailAndPassword(auth, e, p) : null);

  if (!signInFn) {
    return {
      ok: false,
      error: "Service d'authentification Firebase indisponible. Vérifiez la connexion réseau."
    };
  }

  let firebaseUser = null;
  let caughtErr = null;
  try {
    const cred = await signInFn(cleanEmail, rawPass);
    firebaseUser = cred?.user || null;
  } catch (err) {
    caughtErr = err;
    firebaseUser = null;
  }

  const caughtCode = String(caughtErr?.code || caughtErr?.message || "").toLowerCase();
  if (caughtCode.includes("operation-not-allowed") || caughtCode.includes("password_login_disabled")) {
    return {
      ok: false,
      error: "La connexion par E-mail / Mot de passe n'est pas encore activée dans Firebase Console (Authentication → Sign-in method). Utilise « Continuer avec Google » ci-dessus ou active le fournisseur E-mail/Mot de passe."
    };
  }

  if (!firebaseUser || !firebaseUser.uid) {
    const count = recordFailedAttempt(now);
    const left = Math.max(0, MAX_FAILED_ATTEMPTS - count);
    return {
      ok: false,
      error: `Identifiants administrateur invalides (${left} tentative(s) restante(s)).`
    };
  }

  const authorizedRole = deps.resolveRoleFn
    ? await deps.resolveRoleFn(firebaseUser)
    : await resolveFirebaseAdminRole(firebaseUser, db);

  if (!authorizedRole || !ADMIN_ROLE_TABS[authorizedRole]) {
    if (auth?.currentUser && !deps.signInFn) {
      try {
        await signOut(auth);
      } catch {}
    }
    const count = recordFailedAttempt(now);
    const left = Math.max(0, MAX_FAILED_ATTEMPTS - count);
    return {
      ok: false,
      error: `Ce compte n'est pas autorisé à accéder au portail d'administration (${left} tentative(s) restante(s)).`
    };
  }

  resetAdminRateLimitForTests();
  const session = {
    email: String(firebaseUser.email || cleanEmail).trim().toLowerCase(),
    role: authorizedRole,
    uid: firebaseUser.uid,
    emailVerified: Boolean(firebaseUser.emailVerified),
    cloudConnected: true,
    loggedInAt: now,
    expiresAt: now + SESSION_TTL_MS
  };

  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
    if (typeof localStorage !== "undefined") localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {}

  await recordAdminAuditLog({
    action: "Connexion Administrateur",
    details: `Connexion Firebase Auth vérifiée (${authorizedRole})`,
    actorEmail: session.email
  });

  return { ok: true, session };
}

/**
 * Connexion administrateur en 1 clic via Google (réservée exclusivement aux comptes autorisés super_admin / admins_eglise).
 */
export async function verifyAdminGoogleSignIn(now = Date.now()) {
  const { auth, db } = getFirebaseServices();
  if (!auth) {
    return { ok: false, error: "Service d'authentification Firebase indisponible." };
  }
  try {
    const res = await loginWithGoogle({ preferRedirect: false });
    if (res?.redirected) {
      return { ok: false, redirected: true };
    }
    const firebaseUser = res?.user || auth.currentUser;
    if (!firebaseUser || !firebaseUser.uid) {
      return { ok: false, error: "La connexion Google a été annulée." };
    }
    const authorizedRole = await resolveFirebaseAdminRole(firebaseUser, db);
    if (!authorizedRole || !ADMIN_ROLE_TABS[authorizedRole]) {
      try {
        await signOut(auth);
      } catch {}
      return {
        ok: false,
        error: "Ce compte Google n'est pas autorisé à accéder au portail d'administration."
      };
    }
    resetAdminRateLimitForTests();
    const session = {
      email: String(firebaseUser.email || "").trim().toLowerCase(),
      role: authorizedRole,
      uid: firebaseUser.uid,
      emailVerified: Boolean(firebaseUser.emailVerified),
      cloudConnected: true,
      loggedInAt: now,
      expiresAt: now + SESSION_TTL_MS
    };
    try {
      if (typeof sessionStorage !== "undefined") sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
      if (typeof localStorage !== "undefined") localStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {}
    await recordAdminAuditLog({
      action: "Connexion Administrateur (Google)",
      details: `Connexion Google Auth vérifiée (${authorizedRole})`,
      actorEmail: session.email
    });
    return { ok: true, session };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Impossible de finaliser la connexion Google administrateur."
    };
  }
}

/* ============================================================================
   PILIER 1 : ANALYTIQUE PÉDAGOGIQUE & MÉTRIQUES AGRÉGÉES
   ============================================================================ */

export function buildChurchAdminMetrics({
  leaderboard = [],
  defiJeanLeaderboard = [],
  groups = [],
  prayers = [],
  memorizationStats = {},
  completedStages = [],
  gameStats = {}
} = {}) {
  const activePilgrims = Math.max(1, leaderboard.length);
  const totalCompletedStages =
    leaderboard.reduce((sum, u) => sum + (Number(u.stagesValidees) || 0), 0) + (completedStages?.length || 0);
  const avgRetention = Number(memorizationStats?.successRate) || 0;

  return {
    activePilgrims,
    defiJeanPlayers: defiJeanLeaderboard.length,
    groupsCount: Math.max(1, groups.length),
    totalCompletedStages,
    memorizedVerses: Number(memorizationStats?.masteredCount) || 0,
    delayedSuccessRate: avgRetention,
    gamesPlayed: Object.values(gameStats || {}).reduce((s, n) => s + (Number(n) || 0), 0),
    prayersPublished: prayers.length,
    reportedPrayersCount: prayers.filter((p) => (p.signaux || 0) > 0).length
  };
}

export function getPedagogicalDifficultyInsights(completedStages = [], EPOCH_STAGES = {}) {
  const insights = [];
  Object.entries(EPOCH_STAGES || {}).forEach(([epochId, stages]) => {
    const total = stages.length || 1;
    const done = stages.filter((s) => completedStages.includes(s.id)).length;
    const rate = Math.round((done / total) * 100);
    insights.push({
      epochId,
      total,
      done,
      completionPct: rate,
      status: rate < 25 ? "À accompagner (démarrage)" : rate < 75 ? "En progression" : "Bien assimilée"
    });
  });
  return insights;
}

/* ============================================================================
   PILIER 2 : ANNONCES & PROGRAMMES D'ÉGLISE
   ============================================================================ */

export function loadLocalAnnouncements() {
  const parsed = readJsonStore(LOCAL_ANNOUNCEMENTS_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

export async function publishChurchAnnouncement({ titre, texte, auteur = "Responsable EEAG Issia", epingle = false }) {
  const cleanTitle = String(titre || "Annonce de l'Église").trim().slice(0, 60);
  const cleanText = String(texte || "").trim().slice(0, 600);
  if (cleanText.length < 5) {
    return { ok: false, error: "Le texte de l'annonce doit contenir au moins 5 caractères." };
  }

  const item = {
    id: `ann_${Date.now()}`,
    titre: cleanTitle,
    texte: cleanText,
    auteur: String(auteur || "Responsable EEAG Issia").slice(0, 40),
    epingle: Boolean(epingle),
    createdAt: Date.now()
  };

  const next = [item, ...loadLocalAnnouncements()].slice(0, 30);
  writeJsonStore(LOCAL_ANNOUNCEMENTS_KEY, next);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "annonces_eglise", item.id), {
        ...item,
        auteurId: auth.currentUser.uid,
        serverCreatedAt: serverTimestamp()
      });
    } catch {}
  }

  await recordAdminAuditLog({ action: "Publication annonce", details: cleanTitle, actorEmail: auteur });
  return { ok: true, item, announcements: next };
}

export async function deleteChurchAnnouncement(annonceId) {
  const next = loadLocalAnnouncements().filter((a) => a.id !== annonceId);
  writeJsonStore(LOCAL_ANNOUNCEMENTS_KEY, next);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && annonceId) {
    try {
      await deleteDoc(doc(db, "annonces_eglise", annonceId));
    } catch {}
  }

  await recordAdminAuditLog({ action: "Suppression annonce", details: annonceId });
  return next;
}

export async function fetchChurchAnnouncements() {
  const local = loadLocalAnnouncements();
  const { db } = getFirebaseServices();
  if (!db) return local;
  try {
    const q = query(collection(db, "annonces_eglise"), orderBy("createdAt", "desc"), limit(20));
    const snap = await getDocs(q);
    const cloud = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.epingle ? 1 : 0) - (a.epingle ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));
    writeJsonStore(LOCAL_ANNOUNCEMENTS_KEY, cloud);
    return cloud;
  } catch {
    return local;
  }
}

/* ============================================================================
   PILIER 3 : PILOTAGE SPIRITUEL & CAMPAGNES / CONCOURS D'ÉGLISE
   ============================================================================ */

const DEFAULT_WEEKLY_CONFIG = {
  versetRef: "Psaume 119:105",
  versetTexte: "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.",
  objectifSemaine: "Lire 1 chapitre par jour et encourager un membre de l'Église sur le Mur de Prières.",
  updatedAt: 0
};

export function loadWeeklySpiritualConfig() {
  return { ...DEFAULT_WEEKLY_CONFIG, ...readJsonStore(WEEKLY_SPIRITUAL_KEY, {}) };
}

export async function saveWeeklySpiritualConfig(cfg = {}) {
  const clean = {
    versetRef: String(cfg.versetRef || DEFAULT_WEEKLY_CONFIG.versetRef).trim().slice(0, 60),
    versetTexte: String(cfg.versetTexte || DEFAULT_WEEKLY_CONFIG.versetTexte).trim().slice(0, 320),
    objectifSemaine: String(cfg.objectifSemaine || DEFAULT_WEEKLY_CONFIG.objectifSemaine).trim().slice(0, 240),
    updatedAt: Date.now()
  };
  writeJsonStore(WEEKLY_SPIRITUAL_KEY, clean);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "config_eglise", "hebdo"), { ...clean, serverUpdatedAt: serverTimestamp() }, { merge: true });
    } catch {}
  }
  await recordAdminAuditLog({ action: "Mise à jour pilotage hebdomadaire", details: clean.versetRef });
  return clean;
}

export function loadChurchCampaigns() {
  const arr = readJsonStore(CAMPAIGNS_STORAGE_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export async function createChurchCampaign({ titre, description, livreCible = "Jean", dateDebut, dateFin }) {
  const cleanTitle = String(titre || "").trim().slice(0, 80);
  if (cleanTitle.length < 3) {
    return { ok: false, error: "Le titre de la campagne doit comporter au moins 3 caractères." };
  }
  const campaign = {
    id: `camp_${Date.now()}`,
    titre: cleanTitle,
    description: String(description || "").trim().slice(0, 300),
    livreCible: String(livreCible || "Jean").trim().slice(0, 40),
    dateDebut: dateDebut || new Date().toISOString().slice(0, 10),
    dateFin: dateFin || new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10),
    active: true,
    createdAt: Date.now()
  };
  const next = [campaign, ...loadChurchCampaigns()].slice(0, 20);
  writeJsonStore(CAMPAIGNS_STORAGE_KEY, next);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "campagnes_eglise", campaign.id), { ...campaign, serverCreatedAt: serverTimestamp() });
    } catch {}
  }
  await recordAdminAuditLog({ action: "Création campagne", details: cleanTitle });
  return { ok: true, campaign, campaigns: next };
}

export async function deleteChurchCampaign(id) {
  const next = loadChurchCampaigns().filter((c) => c.id !== id);
  writeJsonStore(CAMPAIGNS_STORAGE_KEY, next);
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && id) {
    try {
      await deleteDoc(doc(db, "campagnes_eglise", id));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Suppression campagne", details: id });
  return next;
}

/* ============================================================================
   PILIER 4 : CMS BIBLIQUE DYNAMIQUE (QUESTIONS QCM & VERSETS LSG 1910)
   ============================================================================ */

export function loadCustomBibleContents() {
  const arr = readJsonStore(CUSTOM_BIBLE_CMS_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export async function addCustomBibleContent({
  type = "verset",
  livre = "Jean",
  ref = "",
  texte = "",
  question = "",
  options = [],
  correctIndex = 0,
  explication = "",
  reponse = "",
  indices = [],
  audioText = "",
  titre = "",
  events = [],
  pairs = []
}) {
  const bookExists = BIBLE_66_BOOKS.some((b) => normalizeStr(b.nom) === normalizeStr(livre));
  if (!bookExists) {
    return { ok: false, error: `Le livre « ${livre} » ne fait pas partie des 66 livres canoniques reconnus.` };
  }
  const cleanRef = String(ref || "").trim().slice(0, 60);
  if (cleanRef.length < 3) {
    return { ok: false, error: "Veuillez indiquer une référence biblique précise (ex. Jean 15:5)." };
  }

  const cleanOpts = (Array.isArray(options) ? options : []).map((o) => String(o || "").trim()).filter(Boolean);

  if (type === "qcm") {
    if (!question || String(question).trim().length < 8) {
      return { ok: false, error: "La question doit contenir au moins 8 caractères." };
    }
    if (cleanOpts.length < 2) {
      return { ok: false, error: "Veuillez fournir au moins 2 choix de réponse." };
    }
  } else if (type === "whoami") {
    const cleanInds = (Array.isArray(indices) ? indices : []).map((x) => String(x || "").trim()).filter(Boolean);
    if (!reponse || cleanInds.length < 3 || cleanOpts.length < 2) {
      return { ok: false, error: "Qui suis-je ? requiert un personnage, 3 indices progressifs et au moins 2 options." };
    }
  } else if (type === "listen") {
    if (!audioText || String(audioText).trim().length < 10 || !question || cleanOpts.length < 2) {
      return { ok: false, error: "Écoute et Reconnais requiert un extrait audio/texte, une question et des choix." };
    }
  } else if (type === "chrono") {
    const validEvents = (Array.isArray(events) ? events : []).filter((e) => e && e.label);
    if (!titre || validEvents.length < 3) {
      return { ok: false, error: "Chronologie requiert un titre et au moins 3 événements ordonnés." };
    }
  } else if (type === "pairs") {
    const validPairs = (Array.isArray(pairs) ? pairs : []).filter((p) => p && p.left && p.right);
    if (!titre || validPairs.length < 3) {
      return { ok: false, error: "Les Paires requièrent un titre et au moins 3 paires associées." };
    }
  } else if (!texte || String(texte).trim().length < 10) {
    return { ok: false, error: "Le texte du verset (Louis Segond 1910) est requis." };
  }

  const item = {
    id: `cms_${Date.now()}`,
    type,
    livre: String(livre).trim(),
    ref: cleanRef,
    texte: String(texte || "").trim().slice(0, 400),
    question: String(question || "").trim().slice(0, 260),
    options: cleanOpts,
    correctIndex: Math.max(0, Number(correctIndex) || 0),
    reponse: String(reponse || "").trim().slice(0, 60),
    indices: (Array.isArray(indices) ? indices : []).map((x) => String(x || "").trim().slice(0, 200)).filter(Boolean),
    audioText: String(audioText || "").trim().slice(0, 500),
    titre: String(titre || "").trim().slice(0, 90),
    events: (Array.isArray(events) ? events : []).map((e, i) => ({
      id: e.id || `ce-${Date.now()}-${i}`,
      label: String(e.label || "").trim().slice(0, 140),
      ref: String(e.ref || cleanRef).trim().slice(0, 40)
    })),
    pairs: (Array.isArray(pairs) ? pairs : []).map((p, i) => ({
      id: p.id || `cp-${Date.now()}-${i}`,
      left: String(p.left || "").trim().slice(0, 90),
      right: String(p.right || "").trim().slice(0, 120)
    })),
    explication: String(explication || "Référence authentique Louis Segond 1910.").trim().slice(0, 320),
    createdAt: Date.now()
  };

  const next = [item, ...loadCustomBibleContents()].slice(0, 100);
  writeJsonStore(CUSTOM_BIBLE_CMS_KEY, next);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "contenus_bibliques", item.id), { ...item, serverCreatedAt: serverTimestamp() });
    } catch {}
  }

  await recordAdminAuditLog({ action: "Ajout contenu biblique CMS", details: `${item.type} · ${item.ref}` });
  return { ok: true, item, contents: next };
}

export async function deleteCustomBibleContent(id) {
  const next = loadCustomBibleContents().filter((c) => c.id !== id);
  writeJsonStore(CUSTOM_BIBLE_CMS_KEY, next);
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && id) {
    try {
      await deleteDoc(doc(db, "contenus_bibliques", id));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Suppression contenu CMS", details: id });
  return next;
}

/* ============================================================================
   PILIER 5 : MODÉRATION MUR DE PRIÈRES & LISTE NOIRE DYNAMIQUE
   ============================================================================ */

export async function approveCommunityPrayer(prayerId) {
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && prayerId) {
    try {
      await updateDoc(doc(db, "prieres", prayerId), { signaux: 0, masque: false });
    } catch {}
  }
  await recordAdminAuditLog({ action: "Approbation prière", details: prayerId });
  return true;
}

export async function toggleCommunityPrayerVisibility(prayerId, masque = true) {
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && prayerId) {
    try {
      await updateDoc(doc(db, "prieres", prayerId), { masque: Boolean(masque) });
    } catch {}
  }
  await recordAdminAuditLog({
    action: masque ? "Masquage prière" : "Affichage prière",
    details: prayerId
  });
  return true;
}

export async function fetchAllPrayersForAdmin() {
  const { db } = getFirebaseServices();
  if (!db) return [];
  try {
    const snap = await getDocs(query(collection(db, "prieres"), orderBy("dateCreation", "desc"), limit(80)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => !["p1", "p2", "p3"].includes(String(p.id)));
  } catch {
    return [];
  }
}

export function loadAccountStatuses() {
  const stored = readJsonStore(ACCOUNT_STATUSES_KEY, null);
  return {
    blockedUids: stored?.blockedUids && typeof stored.blockedUids === "object" ? { ...stored.blockedUids } : {},
    hiddenLeaderboardUids: stored?.hiddenLeaderboardUids && typeof stored.hiddenLeaderboardUids === "object" ? { ...stored.hiddenLeaderboardUids } : {},
    updatedAt: Number(stored?.updatedAt) || 0
  };
}

async function mutateAccountStatusesTransaction(mutator, auditAction, auditDetails) {
  const { db, auth } = getFirebaseServices();
  const localCurrent = loadAccountStatuses();

  if (db && auth?.currentUser?.uid) {
    try {
      const ref = doc(db, "config_eglise", "comptes_statuts");
      const txResult = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const base = snap.exists()
          ? {
              blockedUids: snap.data()?.blockedUids && typeof snap.data().blockedUids === "object" ? { ...snap.data().blockedUids } : {},
              hiddenLeaderboardUids: snap.data()?.hiddenLeaderboardUids && typeof snap.data().hiddenLeaderboardUids === "object" ? { ...snap.data().hiddenLeaderboardUids } : {},
              updatedAt: Number(snap.data()?.updatedAt) || 0
            }
          : localCurrent;
        const next = mutator(base);
        const clean = {
          blockedUids: next.blockedUids || {},
          hiddenLeaderboardUids: next.hiddenLeaderboardUids || {},
          updatedAt: Date.now()
        };
        tx.set(ref, { ...clean, serverUpdatedAt: serverTimestamp() });
        return clean;
      });
      writeJsonStore(ACCOUNT_STATUSES_KEY, txResult);
      await recordAdminAuditLog({ action: auditAction, details: auditDetails });
      return txResult;
    } catch {
      // Fallback local ci-dessous si hors-ligne
    }
  }

  const next = mutator(localCurrent);
  const clean = {
    blockedUids: next.blockedUids || {},
    hiddenLeaderboardUids: next.hiddenLeaderboardUids || {},
    updatedAt: Date.now()
  };
  writeJsonStore(ACCOUNT_STATUSES_KEY, clean);
  await recordAdminAuditLog({ action: auditAction, details: auditDetails });
  return clean;
}

export async function setPlayerAccountBlocked(uid, { blocked = true, pseudo = "", reason = "" } = {}) {
  const cleanUid = String(uid || "").trim();
  if (!cleanUid) return loadAccountStatuses();
  return mutateAccountStatusesTransaction(
    (current) => {
      const nextBlocked = { ...(current.blockedUids || {}) };
      if (blocked) {
        nextBlocked[cleanUid] = {
          pseudo: String(pseudo || "Pèlerin").replace(/[<>]/g, "").trim().slice(0, 40),
          reason: String(reason || "Compte temporairement suspendu par l'administration de l'église.").replace(/[<>]/g, "").trim().slice(0, 200),
          blockedAt: Date.now()
        };
      } else {
        delete nextBlocked[cleanUid];
      }
      return { ...current, blockedUids: nextBlocked };
    },
    blocked ? "Blocage compte joueur" : "Déblocage compte joueur",
    `${pseudo || cleanUid}${blocked && reason ? ` — ${reason}` : ""}`
  );
}

export async function setPlayerLeaderboardHidden(uid, { hidden = true, pseudo = "" } = {}) {
  const cleanUid = String(uid || "").trim();
  if (!cleanUid) return loadAccountStatuses();
  return mutateAccountStatusesTransaction(
    (current) => {
      const nextHidden = { ...(current.hiddenLeaderboardUids || {}) };
      if (hidden) {
        nextHidden[cleanUid] = true;
      } else {
        delete nextHidden[cleanUid];
      }
      return { ...current, hiddenLeaderboardUids: nextHidden };
    },
    hidden ? "Masquage joueur du classement" : "Affichage joueur au classement",
    pseudo || cleanUid
  );
}

export async function deleteCommunityPrayerAdmin(prayerId) {
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && prayerId) {
    try {
      await deleteDoc(doc(db, "prieres", prayerId));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Suppression définitive prière", details: prayerId });
  return true;
}

export function loadDynamicBlacklist() {
  const arr = readJsonStore(DYNAMIC_BLACKLIST_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export async function saveDynamicBlacklist(words = []) {
  const clean = Array.from(
    new Set(
      (Array.isArray(words) ? words : String(words || "").split(/[,\n;]+/))
        .map((w) => String(w || "").trim().toLowerCase())
        .filter((w) => w.length >= 2)
    )
  ).slice(0, 120);
  writeJsonStore(DYNAMIC_BLACKLIST_KEY, clean);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "config_eglise", "moderation"), { forbiddenWords: clean, updatedAt: Date.now() }, { merge: true });
    } catch {}
  }
  await recordAdminAuditLog({ action: "Mise à jour liste noire modération", details: `${clean.length} mot(s)` });
  return clean;
}

/* ============================================================================
   PILIER 6 : JOUEURS, PSEUDOS RÉSERVÉS & 2 CLASSEMENTS (PÈLERINAGE + DÉFI JEAN)
   ============================================================================ */

export async function fetchRegisteredPseudos() {
  const { db } = getFirebaseServices();
  if (!db) return [];
  try {
    const snap = await getDocs(query(collection(db, "pseudos_enregistres"), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    return [];
  }
}

export async function releaseReservedPseudo(cleanPseudo) {
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && cleanPseudo) {
    try {
      await deleteDoc(doc(db, "pseudos_enregistres", cleanPseudo));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Libération pseudo", details: cleanPseudo });
  return true;
}

export async function fetchDefiJeanLeaderboard() {
  const { db } = getFirebaseServices();
  if (!db) return [];
  try {
    const snap = await getDocs(query(collection(db, "classement_defi_jean"), orderBy("scoreTotal", "desc"), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    return [];
  }
}

export async function removeLeaderboardEntry(collectionName = "classement_pelerins", entryId = "") {
  if (!["classement_pelerins", "classement_defi_jean"].includes(collectionName) || !entryId) return false;
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await deleteDoc(doc(db, collectionName, entryId));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Modération classement", details: `${collectionName}/${entryId}` });
  return true;
}

/* ============================================================================
   PILIER 7 : GESTION DES GROUPES D'ÉGLISE
   ============================================================================ */

export async function deleteChurchGroupAdmin(code) {
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && code) {
    try {
      await deleteDoc(doc(db, "groupes_eglise", code));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Suppression groupe d'Église", details: code });
  return true;
}

/* ============================================================================
   PILIER 8 : DIFFUSION DE NOTIFICATIONS GLOBALES IN-APP
   ============================================================================ */

export function loadGlobalBroadcasts() {
  const arr = readJsonStore(GLOBAL_BROADCASTS_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export async function broadcastGlobalNotification({ title, body, targetTab = "Accueil" }) {
  const cleanTitle = String(title || "Message de l'Église").trim().slice(0, 70);
  const cleanBody = String(body || "").trim().slice(0, 400);
  if (cleanBody.length < 5) {
    return { ok: false, error: "Le corps de la notification doit contenir au moins 5 caractères." };
  }
  const item = {
    id: `glob_${Date.now()}`,
    title: cleanTitle,
    body: cleanBody,
    targetTab,
    createdAt: Date.now()
  };
  const next = [item, ...loadGlobalBroadcasts()].slice(0, 20);
  writeJsonStore(GLOBAL_BROADCASTS_KEY, next);

  // Diffuse aussi comme annonce officielle épinglée pour tous les joueurs connectés
  await publishChurchAnnouncement({
    titre: `🔔 ${cleanTitle}`,
    texte: cleanBody,
    auteur: "Administration EEAG Issia",
    epingle: true
  });
  await recordAdminAuditLog({ action: "Notification globale", details: cleanTitle });
  return { ok: true, item, broadcasts: next };
}

/* ============================================================================
   PILIER 9 : RÔLES HIÉRARCHIQUES (RBAC) & JOURNAL D'AUDIT
   ============================================================================ */

export function loadAdminTeam() {
  const stored = readJsonStore(ADMIN_TEAM_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  return [{ uid: "owner-eeag", email: SUPER_ADMIN_EMAIL, nom: "Super Administrateur EEAG", role: "super_admin" }];
}

export async function upsertAdminMember({ uid, email, nom, role = "moderateur" }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanUid = String(uid || cleanEmail).trim();
  const validRole = ["super_admin", "enseignant", "moderateur"].includes(role) ? role : "moderateur";
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { ok: false, error: "Adresse e-mail valide requise." };
  }
  const team = loadAdminTeam().filter((m) => m.email !== cleanEmail && m.uid !== cleanUid);
  const member = { uid: cleanUid, email: cleanEmail, nom: String(nom || cleanEmail).trim().slice(0, 50), role: validRole, updatedAt: Date.now() };
  const next = [member, ...team];

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    if (!cleanUid || cleanUid.includes("@")) {
      return { ok: false, error: "Saisis l'UID Firebase exact du membre pour enregistrer son accès cloud en toute sécurité." };
    }
    try {
      await setDoc(doc(db, "admins_eglise", cleanUid), member, { merge: true });
    } catch {
      return { ok: false, error: "Impossible d'enregistrer ce rôle dans Firestore (droits Super Admin requis)." };
    }
  }

  writeJsonStore(ADMIN_TEAM_KEY, next);
  await recordAdminAuditLog({ action: "Attribution rôle admin", details: `${cleanEmail} -> ${validRole}` });
  return { ok: true, team: next };
}

export async function removeAdminMember(uidOrEmail) {
  if (uidOrEmail === SUPER_ADMIN_EMAIL || uidOrEmail === "owner-eeag") {
    return { ok: false, error: "Le Super Administrateur principal ne peut pas être retiré." };
  }
  const currentTeam = loadAdminTeam();
  const targetMember = currentTeam.find((m) => m.uid === uidOrEmail || m.email === uidOrEmail);
  const resolvedUid = targetMember?.uid || uidOrEmail;
  const next = currentTeam.filter((m) => m.uid !== uidOrEmail && m.email !== uidOrEmail);
  writeJsonStore(ADMIN_TEAM_KEY, next);
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid && resolvedUid && !String(resolvedUid).includes("@") && resolvedUid !== "owner-eeag") {
    try {
      await deleteDoc(doc(db, "admins_eglise", String(resolvedUid)));
    } catch {}
  }
  await recordAdminAuditLog({ action: "Retrait rôle admin", details: `${targetMember?.email || uidOrEmail} (${resolvedUid})` });
  return { ok: true, team: next };
}

export async function fetchAdminTeamFromCloud() {
  const local = loadAdminTeam();
  const { db, auth } = getFirebaseServices();
  if (!db || !auth?.currentUser?.uid) return local;
  try {
    const snap = await getDocs(query(collection(db, "admins_eglise"), limit(50)));
    const cloud = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    const hasOwner = cloud.some((m) => m.email === SUPER_ADMIN_EMAIL || m.role === "super_admin");
    const merged = hasOwner
      ? cloud
      : [{ uid: "owner-eeag", email: SUPER_ADMIN_EMAIL, nom: "Super Administrateur EEAG", role: "super_admin" }, ...cloud];
    writeJsonStore(ADMIN_TEAM_KEY, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function fetchAdminAuditLogsFromCloud() {
  const local = loadAdminAuditLogs();
  const { db, auth } = getFirebaseServices();
  if (!db || !auth?.currentUser?.uid) return local;
  try {
    const snap = await getDocs(query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(50)));
    const cloud = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (cloud.length > 0) {
      writeJsonStore(ADMIN_AUDIT_LOGS_KEY, cloud);
      return cloud;
    }
    return local;
  } catch {
    return local;
  }
}

export function loadAdminAuditLogs() {
  const arr = readJsonStore(ADMIN_AUDIT_LOGS_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export async function recordAdminAuditLog({ action, details = "", actorEmail = "" }) {
  const { db, auth } = getFirebaseServices();
  const sessionEmail = loadAdminSession()?.email || "";
  const resolvedEmail = String(actorEmail || auth?.currentUser?.email || sessionEmail || SUPER_ADMIN_EMAIL).slice(0, 60);
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    action: String(action || "Action").slice(0, 80),
    details: String(details || "").slice(0, 200),
    actorEmail: resolvedEmail,
    ...(auth?.currentUser?.uid ? { actorUid: auth.currentUser.uid } : {}),
    timestamp: Date.now()
  };
  const next = [entry, ...loadAdminAuditLogs()].slice(0, 80);
  writeJsonStore(ADMIN_AUDIT_LOGS_KEY, next);

  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "audit_logs", entry.id), { ...entry, serverTimestamp: serverTimestamp() });
    } catch {}
  }
  return entry;
}

/* ============================================================================
   PILIER 10 : MAINTENANCE, FEATURE FLAGS & SAUVEGARDE JSON / CSV
   ============================================================================ */

const DEFAULT_SYSTEM_FLAGS = {
  maintenanceMode: false,
  maintenanceMessage: "Maintenance spirituelle ou mise à jour en cours — vos données restent en sécurité.",
  prayersEnabled: true,
  showPrayerWall: true,
  showLeaderboard: true,
  showChurchGroups: true,
  duelsEnabled: true,
  dailyChallengeEnabled: true,
  guestLimitsEnabled: true,
  guestMaxFreeStages: 3,
  guestMaxDailyMiniGames: 2,
  guestMaxCarnetNotes: 1,
  guestMaxLeitnerVerses: 2,
  guestMaxBlessingDownloads: 1,
  webPushVapidKey: ""
};

export function loadSystemFlags() {
  return { ...DEFAULT_SYSTEM_FLAGS, ...readJsonStore(SYSTEM_FLAGS_KEY, {}) };
}

function clampGuestQuota(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export async function saveSystemFlags(flags = {}) {
  const clean = {
    maintenanceMode: Boolean(flags.maintenanceMode),
    maintenanceMessage: String(flags.maintenanceMessage || DEFAULT_SYSTEM_FLAGS.maintenanceMessage).slice(0, 220),
    prayersEnabled: flags.prayersEnabled !== false,
    showPrayerWall: flags.showPrayerWall !== false,
    showLeaderboard: flags.showLeaderboard !== false,
    showChurchGroups: flags.showChurchGroups !== false,
    duelsEnabled: flags.duelsEnabled !== false,
    dailyChallengeEnabled: flags.dailyChallengeEnabled !== false,
    guestLimitsEnabled: flags.guestLimitsEnabled !== false,
    guestMaxFreeStages: clampGuestQuota(flags.guestMaxFreeStages, 0, 20, DEFAULT_SYSTEM_FLAGS.guestMaxFreeStages),
    guestMaxDailyMiniGames: clampGuestQuota(flags.guestMaxDailyMiniGames, 0, 20, DEFAULT_SYSTEM_FLAGS.guestMaxDailyMiniGames),
    guestMaxCarnetNotes: clampGuestQuota(flags.guestMaxCarnetNotes, 0, 10, DEFAULT_SYSTEM_FLAGS.guestMaxCarnetNotes),
    guestMaxLeitnerVerses: clampGuestQuota(flags.guestMaxLeitnerVerses, 0, 10, DEFAULT_SYSTEM_FLAGS.guestMaxLeitnerVerses),
    guestMaxBlessingDownloads: clampGuestQuota(flags.guestMaxBlessingDownloads, 0, 5, DEFAULT_SYSTEM_FLAGS.guestMaxBlessingDownloads),
    webPushVapidKey: String(flags.webPushVapidKey || "").trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 180),
    updatedAt: Date.now()
  };
  writeJsonStore(SYSTEM_FLAGS_KEY, clean);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "config_eglise", "systeme"), { ...clean, serverUpdatedAt: serverTimestamp() }, { merge: true });
    } catch {}
  }
  await recordAdminAuditLog({ action: "Mise à jour paramètres système", details: `maintenance=${clean.maintenanceMode}, prieres=${clean.prayersEnabled}` });
  return clean;
}

export function buildFullAdminBackupPayload(extraState = {}) {
  return {
    exportedAt: new Date().toISOString(),
    application: "Le Grand Pèlerinage de la Bible V2.0 — EEAG Issia",
    weeklySpiritualConfig: loadWeeklySpiritualConfig(),
    announcements: loadLocalAnnouncements(),
    campaigns: loadChurchCampaigns(),
    customBibleContents: loadCustomBibleContents(),
    gamesConfig: loadGamesAdminConfig(),
    appIdentity: loadAppIdentity(),
    accountStatuses: loadAccountStatuses(),
    blessingsConfig: loadBlessingsConfig(),
    dynamicBlacklist: loadDynamicBlacklist(),
    adminTeam: loadAdminTeam(),
    systemFlags: loadSystemFlags(),
    auditLogs: loadAdminAuditLogs(),
    ...extraState
  };
}

function sanitizeCsvCell(value) {
  let s = String(value ?? "").replace(/[\r\n]+/g, " ").trim();
  // Neutralisation anti-injection de formules tableur (Excel/LibreOffice : =, +, -, @, tab)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportLeaderboardCsv(entries = []) {
  const header = ["Rang", "Nom / Pseudo", "XP", "Perles", "Étapes Validées"];
  const rows = (Array.isArray(entries) ? entries : []).map((u, i) => [
    i + 1,
    sanitizeCsvCell(u.nom || u.pseudo || "Pèlerin"),
    Number(u.xp ?? u.points ?? u.scoreTotal) || 0,
    Number(u.pearls ?? u.perles ?? u.etoilesTotal) || 0,
    Number(u.stagesValidees ?? u.niveauxDebloques) || 0
  ]);
  return [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
}

/* ============================================================================
   PILIER 11 : STUDIO DES JEUX (ACTIVATION, VEDETTE, MULTIPLICATEUR XP)
   ============================================================================ */

export const DEFAULT_GAMES_ADMIN_CONFIG = {
  enabledGames: {
    daily: true,
    mystery: true,
    berean: true,
    prophecy: true,
    whosaid: true,
    shield: true,
    parables: true,
    atlas: true,
    wordgrid: true,
    churchquiz: true,
    whoami: true,
    chrono: true,
    pairs: true,
    treasure: true,
    listen: true,
    duel: true,
    characters: true,
    arena: true,
    books66: true
  },
  featuredGameId: "daily",
  xpMultiplier: 1,
  updatedAt: 0
};

export function loadGamesAdminConfig() {
  const stored = readJsonStore(GAMES_ADMIN_CONFIG_KEY, {});
  const rawMult = Number(stored?.xpMultiplier);
  return {
    ...DEFAULT_GAMES_ADMIN_CONFIG,
    ...(stored || {}),
    xpMultiplier: [1, 1.5, 2].includes(rawMult) ? rawMult : DEFAULT_GAMES_ADMIN_CONFIG.xpMultiplier,
    enabledGames: {
      ...DEFAULT_GAMES_ADMIN_CONFIG.enabledGames,
      ...((stored && stored.enabledGames) || {})
    }
  };
}

export async function saveGamesAdminConfig(cfg = {}) {
  const clean = {
    enabledGames: {
      ...DEFAULT_GAMES_ADMIN_CONFIG.enabledGames,
      ...((cfg && cfg.enabledGames) || {})
    },
    featuredGameId: String(cfg.featuredGameId || DEFAULT_GAMES_ADMIN_CONFIG.featuredGameId),
    xpMultiplier: [1, 1.5, 2].includes(Number(cfg.xpMultiplier)) ? Number(cfg.xpMultiplier) : 1,
    updatedAt: Date.now()
  };
  writeJsonStore(GAMES_ADMIN_CONFIG_KEY, clean);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "config_eglise", "jeux"), { ...clean, serverUpdatedAt: serverTimestamp() }, { merge: true });
    } catch {}
  }
  await recordAdminAuditLog({
    action: "Configuration Studio des Jeux",
    details: `vedette=${clean.featuredGameId}, multiplicateur=${clean.xpMultiplier}x`
  });
  return clean;
}

export function loadAppIdentity() {
  const stored = readJsonStore(APP_IDENTITY_STORAGE_KEY, null);
  return sanitizeAppIdentity({ ...DEFAULT_APP_IDENTITY, ...(stored || {}) });
}

export async function saveAppIdentity(raw = {}) {
  const clean = sanitizeAppIdentity({
    ...DEFAULT_APP_IDENTITY,
    ...(raw || {}),
    updatedAt: Date.now()
  });
  writeJsonStore(APP_IDENTITY_STORAGE_KEY, clean);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "config_eglise", "identite"), { ...clean, serverUpdatedAt: serverTimestamp() }, { merge: true });
    } catch {}
  }
  await recordAdminAuditLog({
    action: "Identité & Informations Application",
    details: `${clean.appName} — ${clean.churchName} (${clean.cityCountry})`
  });
  return clean;
}

/* ============================================================================
   PILIER 12 : CARTES DE BÉNÉDICTION WHATSAPP & FRATERNELLES
   ============================================================================ */

export const DEFAULT_BLESSING_CARDS = [
  {
    id: "bl-psa-23",
    ref: "Psaume 23:1-3",
    texte: "L'Éternel est mon berger : je ne manquerai de rien. Il me fait reposer dans de verts pâturages, Il me dirige près des eaux paisibles. Il restaure mon âme.",
    theme: "Paix & Restauration",
    message: "Que le Seigneur restaure ton âme aujourd'hui."
  },
  {
    id: "bl-jer-29",
    ref: "Jérémie 29:11",
    texte: "Car je connais les projets que j'ai formés sur vous, dit l'Éternel, projets de paix et non de malheur, afin de vous donner un avenir et de l'espérance.",
    theme: "Espérance & Avenir",
    message: "L'Éternel prépare un avenir rempli d'espérance pour toi."
  },
  {
    id: "bl-jea-14",
    ref: "Jean 14:27",
    texte: "Je vous laisse la paix, je vous donne ma paix. Je ne vous donne pas comme le monde donne. Que votre cœur ne se trouble point, et ne s'alarme point.",
    theme: "Sérénité divine",
    message: "Que la paix du Seigneur repose sur toi et ta maison aujourd'hui."
  },
  {
    id: "bl-phi-4",
    ref: "Philippiens 4:13",
    texte: "Je puis tout par celui qui me fortifie.",
    theme: "Force & Courage",
    message: "Sois fortifié(e) par la grâce du Seigneur !"
  },
  {
    id: "bl-esa-40",
    ref: "Ésaïe 40:31",
    texte: "Mais ceux qui se confient en l'Éternel renouvellent leur force. Ils prennent le vol comme les aigles ; ils courent, et ne se lassent point, ils marchent, et ne se fatiguent point.",
    theme: "Renouvellement",
    message: "Que Dieu renouvelle tes forces comme celles de l'aigle."
  },
  {
    id: "bl-nom-6",
    ref: "Nombres 6:24-26",
    texte: "Que l'Éternel te bénisse, et qu'il te garde ! Que l'Éternel fasse luire sa face sur toi, et qu'il t'accorde sa grâce ! Que l'Éternel tourne sa face vers toi, et qu'il te donne la paix !",
    theme: "Bénédiction sacerdotale",
    message: "Que la bénédiction et la grâce de Dieu brillent sur ta vie."
  }
];

export const DEFAULT_BLESSING_THEMES = [
  { id: "or-celeste", nom: "Or Céleste", bg1: "#0f172a", bg2: "#1e1b4b", gold: "#f59e0b", accent: "#fbbf24" },
  { id: "emeraude", nom: "Jardin d'Éden", bg1: "#064e3b", bg2: "#022c22", gold: "#34d399", accent: "#a7f3d0" },
  { id: "saphir", nom: "Ciel de Gloire", bg1: "#1e3a8a", bg2: "#0f172a", gold: "#60a5fa", accent: "#93c5fd" },
  { id: "crepuscule", nom: "Flamme Sacrée", bg1: "#4c0519", bg2: "#1c1917", gold: "#fb7185", accent: "#fda4af" }
];

const DEFAULT_BLESSINGS_SETTINGS = {
  defaultDedication: "Que la paix et la grâce de Dieu inondent ta journée !",
  churchSubtitle: "Église Évangélique Assemblée de la Grâce — Issia (Côte d'Ivoire)",
  shareUrl: "https://jeux-eeag.vercel.app"
};

export function loadBlessingsConfig() {
  const stored = readJsonStore(BLESSINGS_ADMIN_KEY, null);
  const cards = Array.isArray(stored?.cards) && stored.cards.length > 0 ? stored.cards : DEFAULT_BLESSING_CARDS;
  const themes = Array.isArray(stored?.themes) && stored.themes.length > 0 ? stored.themes : DEFAULT_BLESSING_THEMES;
  return {
    cards,
    themes,
    defaultDedication: stored?.defaultDedication || DEFAULT_BLESSINGS_SETTINGS.defaultDedication,
    churchSubtitle: stored?.churchSubtitle || DEFAULT_BLESSINGS_SETTINGS.churchSubtitle,
    shareUrl: stored?.shareUrl || DEFAULT_BLESSINGS_SETTINGS.shareUrl
  };
}

async function persistBlessingsConfig(nextCfg, auditAction, auditDetails) {
  writeJsonStore(BLESSINGS_ADMIN_KEY, nextCfg);
  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await setDoc(doc(db, "config_eglise", "benedictions"), { ...nextCfg, serverUpdatedAt: serverTimestamp() }, { merge: true });
    } catch {}
  }
  await recordAdminAuditLog({ action: auditAction, details: auditDetails });
  return nextCfg;
}

export async function addAdminBlessingCard({ ref, texte, theme, message = "" }) {
  const cleanRef = String(ref || "").trim().slice(0, 60);
  const cleanText = String(texte || "").trim().slice(0, 420);
  const cleanTheme = String(theme || "Bénédiction").trim().slice(0, 50);
  if (cleanRef.length < 3 || cleanText.length < 10) {
    return { ok: false, error: "Veuillez indiquer une référence biblique et un verset Louis Segond 1910 complets." };
  }
  const current = loadBlessingsConfig();
  const card = {
    id: `bl-${Date.now()}`,
    ref: cleanRef,
    texte: cleanText,
    theme: cleanTheme,
    message: String(message || cleanTheme).trim().slice(0, 200)
  };
  const next = { ...current, cards: [card, ...current.cards].slice(0, 30) };
  await persistBlessingsConfig(next, "Ajout carte de bénédiction", cleanRef);
  return { ok: true, card, config: next };
}

export async function deleteAdminBlessingCard(cardId) {
  const current = loadBlessingsConfig();
  const remaining = current.cards.filter((c) => c.id !== cardId);
  if (remaining.length === 0) {
    return { ok: false, error: "Au moins 1 carte de bénédiction doit rester active.", config: current };
  }
  const next = { ...current, cards: remaining };
  await persistBlessingsConfig(next, "Suppression carte bénédiction", cardId);
  return { ok: true, config: next };
}

export async function resetAdminBlessingCards() {
  const current = loadBlessingsConfig();
  const next = { ...current, cards: DEFAULT_BLESSING_CARDS, themes: DEFAULT_BLESSING_THEMES };
  await persistBlessingsConfig(next, "Réinitialisation cartes bénédiction", "Catalogue par défaut restauré");
  return next;
}

export async function addAdminBlessingTheme({ nom, bg1 = "#0f172a", bg2 = "#1e1b4b", gold = "#f59e0b", accent = "#fbbf24" }) {
  const cleanNom = String(nom || "").trim().slice(0, 30);
  if (cleanNom.length < 2) {
    return { ok: false, error: "Le nom du thème visuel doit comporter au moins 2 caractères." };
  }
  const current = loadBlessingsConfig();
  const newTheme = { id: `th-${Date.now()}`, nom: cleanNom, bg1, bg2, gold, accent };
  const next = { ...current, themes: [...current.themes, newTheme].slice(0, 12) };
  await persistBlessingsConfig(next, "Ajout thème carte bénédiction", cleanNom);
  return { ok: true, theme: newTheme, config: next };
}

export async function deleteAdminBlessingTheme(themeId) {
  const current = loadBlessingsConfig();
  const remaining = current.themes.filter((t) => t.id !== themeId);
  if (remaining.length === 0) {
    return { ok: false, error: "Au moins 1 thème visuel doit rester actif.", config: current };
  }
  const next = { ...current, themes: remaining };
  await persistBlessingsConfig(next, "Suppression thème carte bénédiction", themeId);
  return { ok: true, config: next };
}

export async function saveBlessingCardSettings({ defaultDedication, churchSubtitle, shareUrl }) {
  const current = loadBlessingsConfig();
  const next = {
    ...current,
    defaultDedication: String(defaultDedication || DEFAULT_BLESSINGS_SETTINGS.defaultDedication).trim().slice(0, 140),
    churchSubtitle: String(churchSubtitle || DEFAULT_BLESSINGS_SETTINGS.churchSubtitle).trim().slice(0, 100),
    shareUrl: String(shareUrl || DEFAULT_BLESSINGS_SETTINGS.shareUrl).trim().slice(0, 120)
  };
  await persistBlessingsConfig(next, "Paramètres cartes bénédiction", next.shareUrl);
  return next;
}

/**
 * Synchronisation descendante (Cloud Firestore -> appareils joueurs & /admin).
 * Charge en parallèle (0 N+1) toutes les configurations gérées dans /admin
 * afin que les changements publiés par les responsables se propagent réellement à toute l'Église.
 */
export async function hydrateAdminConfigsFromCloud(dbOverride = null) {
  const db = dbOverride || getFirebaseServices().db;
  const fallback = {
    gamesConfig: loadGamesAdminConfig(),
    appIdentity: loadAppIdentity(),
    accountStatuses: loadAccountStatuses(),
    blessingsConfig: loadBlessingsConfig(),
    weeklySpiritualConfig: loadWeeklySpiritualConfig(),
    systemFlags: loadSystemFlags(),
    blacklist: loadDynamicBlacklist(),
    customBibleContents: loadCustomBibleContents(),
    campaigns: loadChurchCampaigns(),
    announcements: loadLocalAnnouncements(),
    hydratedFromCloud: false
  };
  if (!db) return fallback;

  const [
    jeuxRes,
    identiteRes,
    statutsRes,
    benedictionsRes,
    hebdoRes,
    systemeRes,
    moderationRes,
    cmsRes,
    campagnesRes,
    annoncesRes
  ] = await Promise.allSettled([
    getDoc(doc(db, "config_eglise", "jeux")),
    getDoc(doc(db, "config_eglise", "identite")),
    getDoc(doc(db, "config_eglise", "comptes_statuts")),
    getDoc(doc(db, "config_eglise", "benedictions")),
    getDoc(doc(db, "config_eglise", "hebdo")),
    getDoc(doc(db, "config_eglise", "systeme")),
    getDoc(doc(db, "config_eglise", "moderation")),
    getDocs(query(collection(db, "contenus_bibliques"), limit(50))),
    getDocs(query(collection(db, "campagnes_eglise"), limit(20))),
    getDocs(query(collection(db, "annonces_eglise"), orderBy("createdAt", "desc"), limit(20)))
  ]);

  let hydrated = false;

  if (jeuxRes.status === "fulfilled" && jeuxRes.value?.exists?.()) {
    const d = jeuxRes.value.data();
    writeJsonStore(GAMES_ADMIN_CONFIG_KEY, {
      ...DEFAULT_GAMES_ADMIN_CONFIG,
      ...d,
      enabledGames: { ...DEFAULT_GAMES_ADMIN_CONFIG.enabledGames, ...(d?.enabledGames || {}) }
    });
    hydrated = true;
  }

  if (identiteRes.status === "fulfilled" && identiteRes.value?.exists?.()) {
    writeJsonStore(APP_IDENTITY_STORAGE_KEY, sanitizeAppIdentity({ ...DEFAULT_APP_IDENTITY, ...identiteRes.value.data() }));
    hydrated = true;
  }

  if (statutsRes.status === "fulfilled" && statutsRes.value?.exists?.()) {
    const d = statutsRes.value.data();
    writeJsonStore(ACCOUNT_STATUSES_KEY, {
      blockedUids: d?.blockedUids && typeof d.blockedUids === "object" ? d.blockedUids : {},
      hiddenLeaderboardUids: d?.hiddenLeaderboardUids && typeof d.hiddenLeaderboardUids === "object" ? d.hiddenLeaderboardUids : {},
      updatedAt: Number(d?.updatedAt) || Date.now()
    });
    hydrated = true;
  }

  if (benedictionsRes.status === "fulfilled" && benedictionsRes.value?.exists?.()) {
    const d = benedictionsRes.value.data();
    writeJsonStore(BLESSINGS_ADMIN_KEY, {
      cards: Array.isArray(d?.cards) && d.cards.length > 0 ? d.cards : DEFAULT_BLESSING_CARDS,
      themes: Array.isArray(d?.themes) && d.themes.length > 0 ? d.themes : DEFAULT_BLESSING_THEMES,
      defaultDedication: d?.defaultDedication || DEFAULT_BLESSINGS_SETTINGS.defaultDedication,
      churchSubtitle: d?.churchSubtitle || DEFAULT_BLESSINGS_SETTINGS.churchSubtitle,
      shareUrl: d?.shareUrl || DEFAULT_BLESSINGS_SETTINGS.shareUrl
    });
    hydrated = true;
  }

  if (hebdoRes.status === "fulfilled" && hebdoRes.value?.exists?.()) {
    writeJsonStore(WEEKLY_SPIRITUAL_KEY, { ...DEFAULT_WEEKLY_CONFIG, ...hebdoRes.value.data() });
    hydrated = true;
  }

  if (systemeRes.status === "fulfilled" && systemeRes.value?.exists?.()) {
    writeJsonStore(SYSTEM_FLAGS_KEY, { ...DEFAULT_SYSTEM_FLAGS, ...systemeRes.value.data() });
    hydrated = true;
  }

  if (moderationRes.status === "fulfilled" && moderationRes.value?.exists?.()) {
    const modData = moderationRes.value.data();
    const words = modData?.forbiddenWords ?? modData?.blacklist;
    if (Array.isArray(words)) {
      writeJsonStore(DYNAMIC_BLACKLIST_KEY, words);
      hydrated = true;
    }
  }

  if (cmsRes.status === "fulfilled" && cmsRes.value?.docs) {
    const items = cmsRes.value.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    writeJsonStore(CUSTOM_BIBLE_CMS_KEY, items);
    hydrated = true;
  }

  if (campagnesRes.status === "fulfilled" && campagnesRes.value?.docs) {
    const camps = campagnesRes.value.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    writeJsonStore(CAMPAIGNS_STORAGE_KEY, camps);
    hydrated = true;
  }

  if (annoncesRes.status === "fulfilled" && annoncesRes.value?.docs) {
    const anns = annoncesRes.value.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.epingle ? 1 : 0) - (a.epingle ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));
    writeJsonStore(LOCAL_ANNOUNCEMENTS_KEY, anns);
    hydrated = true;
  }

  return {
    gamesConfig: loadGamesAdminConfig(),
    appIdentity: loadAppIdentity(),
    accountStatuses: loadAccountStatuses(),
    blessingsConfig: loadBlessingsConfig(),
    weeklySpiritualConfig: loadWeeklySpiritualConfig(),
    systemFlags: loadSystemFlags(),
    blacklist: loadDynamicBlacklist(),
    customBibleContents: loadCustomBibleContents(),
    campaigns: loadChurchCampaigns(),
    announcements: loadLocalAnnouncements(),
    hydratedFromCloud: hydrated
  };
}
