import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  deleteUser,
  updatePassword,
  updateProfile
} from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  enableNetwork,
  disableNetwork
} from "firebase/firestore";
import { reconcilePelerinData, reconcileCarnetNotes, reconcilePrayers } from "./dataReconciliation.js";
import { getReportedPrayerIds, reportPrayerLocally } from "./moderation.js";
import { sendWelcomeEmail } from "./brevoMailer.js";
import { clampScore } from "./progression.js";

const FIRST_PARTY_AUTH_HOSTS = new Set(["jeux-eeag.vercel.app"]);

export function resolveFirebaseAuthDomain() {
  if (typeof window !== "undefined" && FIRST_PARTY_AUTH_HOSTS.has(window.location?.hostname)) {
    return window.location.hostname;
  }
  const envDomain = typeof import.meta !== "undefined" ? import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN : "";
  if (envDomain) return envDomain;
  return "defi-jean.firebaseapp.com";
}

// Configuration des services Cloud (projet defi-jean — authDomain first-party sur jeux-eeag.vercel.app)
export const firebaseConfig = {
  apiKey: (typeof import.meta !== "undefined" && import.meta.env?.VITE_FIREBASE_API_KEY) || "AIzaSyDsIYH4rplT1giMld2cxq4x1IqWMnyIZ6Q",
  authDomain: resolveFirebaseAuthDomain(),
  projectId: (typeof import.meta !== "undefined" && import.meta.env?.VITE_FIREBASE_PROJECT_ID) || "defi-jean",
  storageBucket: (typeof import.meta !== "undefined" && import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET) || "defi-jean.firebasestorage.app",
  messagingSenderId: (typeof import.meta !== "undefined" && import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID) || "23332908996",
  appId: (typeof import.meta !== "undefined" && import.meta.env?.VITE_FIREBASE_APP_ID) || "1:23332908996:web:7ac92b21d43c01b23a7e91"
};

/**
 * Vérifie si la configuration Firebase est présente.
 */
export function isFirebaseCloudActive() {
  try {
    return Boolean(firebaseConfig.apiKey && firebaseConfig.apiKey.length > 10);
  } catch {
    return false;
  }
}

let app = null;
let auth = null;
let db = null;
let isInitialized = false;

// Identifiant persistant pour visiteur invité non connecté
export function getLocalPilgrimId() {
  try {
    let id = localStorage.getItem("pelerin_local_uuid");
    if (!id) {
      id = "pelerin_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now().toString(36);
      localStorage.setItem("pelerin_local_uuid", id);
    }
    return id;
  } catch {
    return "pelerin_visiteur";
  }
}

export function getFirebaseServices() {
  if (isInitialized) return { app, auth, db };

  try {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    try {
      auth.languageCode = "fr";
    } catch {}

    // Initialisation moderne du cache persistant Firestore avec détection de long-polling
    try {
      db = initializeFirestore(app, {
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch {
      db = getFirestore(app);
    }

    isInitialized = true;
  } catch {
    // Mode local automatique si non disponible
  }

  return { app, auth, db };
}

/**
 * Active le réseau Firestore lors de la reconnexion internet
 */
export async function setFirestoreOnline() {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await enableNetwork(db);
  } catch {}
}

/**
 * Désactive le réseau Firestore quand l'appareil passe hors ligne
 */
export async function setFirestoreOffline() {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await disableNetwork(db);
  } catch {}
}

const GOOGLE_REDIRECT_PENDING_KEY = "pelerin_google_redirect_pending";

export function isSameOriginAuthDomain() {
  try {
    return typeof window !== "undefined" && window.location?.hostname === firebaseConfig.authDomain;
  } catch {
    return false;
  }
}

/**
 * Initialise l'authentification réelle du pèlerin (ZÉRO session simulée)
 */
export async function initPelerinAuth(onUserReady, onRedirectIssue = null) {
  // Nettoyage de toute ancienne trace de fausse session simulée
  try {
    localStorage.removeItem("pelerin_active_account");
  } catch {}

  const { auth } = getFirebaseServices();
  if (!auth) {
    onUserReady(null, "offline");
    return () => {};
  }

  let wasRedirectPending = false;
  let lastDispatchedUid = undefined;
  const dispatchUser = (u, mode) => {
    const nextKey = u && !u.isAnonymous ? u.uid : null;
    if (lastDispatchedUid === nextKey && nextKey !== null) return;
    lastDispatchedUid = nextKey;
    onUserReady(u, mode);
  };
  try {
    const pendingTs = Number(sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) || "0");
    if (pendingTs > 0 && Date.now() - pendingTs < 5 * 60 * 1000) {
      wasRedirectPending = true;
    }
    sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {}

  try {
    // Finaliser automatiquement un retour de redirection Google et détecter un blocage cookies tiers
    getRedirectResult(auth)
      .then((redirectRes) => {
        if (redirectRes?.user) {
          try {
            sessionStorage.setItem("pelerinage_entered_session_v1", "true");
          } catch {}
          finalizeGoogleUserProfile(redirectRes.user).catch(() => {});
          dispatchUser(redirectRes.user, "cloud");
        } else if (wasRedirectPending && !auth.currentUser && typeof onRedirectIssue === "function") {
          console.warn("[Pèlerinage Auth] Retour Google sans session : stockage/cookies tiers bloqué par le navigateur.");
          onRedirectIssue(
            "Ton navigateur a empêché de finaliser la connexion après le choix du compte Google (cookies tiers bloqués). Autorise les cookies pour ce site ou connecte-toi par e-mail et mot de passe."
          );
        }
      })
      .catch((err) => {
        console.warn("[Pèlerinage Auth] Erreur getRedirectResult:", err?.code || err?.message);
        if (typeof onRedirectIssue === "function") {
          onRedirectIssue(translateAuthError(err));
        }
      });

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user && !user.isAnonymous) {
        dispatchUser(user, "cloud");
      } else {
        // Utilisateur non connecté : mode invité réel, sa progression reste sur cet appareil
        dispatchUser(null, "guest");
      }
    });
    return unsub;
  } catch {
    dispatchUser(null, "guest");
    return () => {};
  }
}

/**
 * Normalise un pseudonyme de pèlerin pour les comparaisons strictes d'unicité (insensible à la casse, aux accents et aux espaces)
 */
export function normalizePseudo(pseudo) {
  return String(pseudo || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 30);
}

/**
 * Vérifie dans la base de données commune si un nom de joueur est déjà utilisé
 * Empêche formellement les doublons de noms entre tous les pèlerins.
 */
export async function checkIsPseudoAvailable(pseudo, currentUid = null) {
  const clean = normalizePseudo(pseudo);
  if (!clean || clean.length < 2) {
    return { available: false, reason: "Le nom de pèlerin doit comporter au moins 2 caractères." };
  }
  if (clean === "ami pelerin" || clean === "visiteur" || clean === "anonyme" || clean === "invite") {
    return { available: false, reason: "Ce nom générique est réservé aux visiteurs invités. Choisis un nom unique." };
  }

  const { db } = getFirebaseServices();
  if (!db) return { available: true, clean };

  try {
    // 1. Contrôle direct (1 seule lecture) dans le registre officiel des pseudos enregistrés
    const pseudoDocRef = doc(db, "pseudos_enregistres", clean);
    const snap = await getDoc(pseudoDocRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data.uid && data.uid !== currentUid) {
        return {
          available: false,
          reason: `Le nom « ${pseudo.trim()} » est déjà utilisé par un autre pèlerin. Veuillez en choisir un autre.`
        };
      }
    }

    return { available: true, clean };
  } catch {
    // Mode hors-ligne ou permissions restreintes : validation locale bienveillante
    return { available: true, clean };
  }
}

/**
 * Réserve un pseudonyme unique pour le joueur connecté dans la base de données
 */
export async function reservePelerinPseudo(uid, newPseudo, oldPseudo = null) {
  if (!uid || !newPseudo) return;
  const newClean = normalizePseudo(newPseudo);
  if (!newClean) return;

  const { db } = getFirebaseServices();
  if (!db) return;

  const avail = await checkIsPseudoAvailable(newClean, uid);
  if (!avail.available) {
    throw new Error(avail.reason || "Ce nom de pèlerin est déjà réservé par un autre joueur.");
  }

  try {
    const targetRef = doc(db, "pseudos_enregistres", newClean);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(targetRef);
      if (snap.exists() && snap.data()?.uid && snap.data().uid !== uid) {
        throw Object.assign(
          new Error(`Le nom « ${newPseudo.trim()} » est déjà utilisé par un autre pèlerin. Veuillez en choisir un autre.`),
          { isPseudoConflict: true }
        );
      }
      tx.set(
        targetRef,
        {
          pseudoOriginal: newPseudo.trim(),
          cleanPseudo: newClean,
          uid,
          dateMiseAJour: serverTimestamp()
        },
        { merge: true }
      );
    });

    if (oldPseudo) {
      const oldClean = normalizePseudo(oldPseudo);
      if (oldClean && oldClean !== newClean) {
        try {
          await deleteDoc(doc(db, "pseudos_enregistres", oldClean));
        } catch {}
      }
    }
  } catch (err) {
    if (err?.isPseudoConflict) throw err;
    // Sauvegarde différée en cas d'absence de réseau
  }
}

/**
 * Traduit et assainit toutes les erreurs pour les joueurs (ZÉRO jargon technique, ZÉRO fuite)
 */
export function translateAuthError(err) {
  if (!err) return "Une difficulté est survenue. Tu peux continuer à jouer sur cet appareil.";
  if (typeof err === "object" && err.isTranslated && err.message) {
    return err.message;
  }
  const code = (typeof err === "object" && err.code ? err.code : "").toLowerCase();
  const rawMsg = (typeof err === "object" && err.message ? err.message : String(err)).toLowerCase();

  // Ne jamais écraser un message utilisateur français déjà traduit (évite la double traduction)
  if (
    !code &&
    typeof err === "object" &&
    typeof err.message === "string" &&
    err.message.length > 15 &&
    !/firebase|api|key|auth\/|token|400|401|403|404|500|script|server|bad request|identitytoolkit|err_|exception|typeerror|referenceerror|network|storage|failed to fetch|cors|csp/i.test(rawMsg)
  ) {
    return err.message;
  }

  // Codes spécifiques Firebase Authentication traduits en langage joueur
  if (code.includes("invalid-email") || rawMsg.includes("invalid-email")) {
    return "Merci de vérifier le format de ton adresse e-mail.";
  }
  if (code.includes("user-not-found") || rawMsg.includes("user-not-found")) {
    return "Aucun compte pèlerin n'est associé à cette adresse. Crée ton compte en un instant !";
  }
  if (code.includes("wrong-password") || rawMsg.includes("wrong-password") || code.includes("invalid-credential") || rawMsg.includes("invalid-credential")) {
    return "L'adresse e-mail ou le mot de passe est incorrect. Vérifie ta saisie pour continuer.";
  }
  if (code.includes("email-already-in-use") || rawMsg.includes("email-already-in-use")) {
    return "Cette adresse e-mail a déjà un compte. Clique sur « Se connecter » pour reprendre ton parcours.";
  }
  if (code.includes("weak-password") || rawMsg.includes("weak-password")) {
    return "Le mot de passe doit comporter au moins 6 caractères pour protéger tes progrès.";
  }
  if (code.includes("popup-closed") || rawMsg.includes("popup-closed")) {
    return "La fenêtre de connexion Google a été refermée avant la fin. Tu peux réessayer ou utiliser la connexion sans popup.";
  }
  if (code.includes("cancelled-popup-request") || rawMsg.includes("cancelled-popup-request")) {
    return "Une fenêtre de connexion Google était déjà ouverte. Réessaie ou utilise la connexion sans popup.";
  }
  if (code.includes("popup-blocked") || rawMsg.includes("popup-blocked")) {
    return "La fenêtre de connexion Google a été bloquée par ton navigateur (ou Brave Shields). Clique sur « Connexion Google sans popup » ci-dessous.";
  }
  if (code.includes("account-exists-with-different-credential") || rawMsg.includes("account-exists-with-different-credential")) {
    return "Un compte existe déjà avec cette adresse e-mail. Connecte-toi par e-mail et mot de passe.";
  }
  if (code.includes("web-storage-unsupported") || rawMsg.includes("missing initial state") || rawMsg.includes("storage")) {
    return "Les cookies/stockage tiers sont bloqués par ton navigateur (ex. Brave Shields). Essaie la connexion sans popup ou désactive le bouclier sur ce site.";
  }
  if (code.includes("too-many-requests") || rawMsg.includes("too-many-requests")) {
    return "Plusieurs tentatives consécutives ont eu lieu. Patiente quelques secondes avant de réessayer.";
  }

  // Erreurs d'API, de réseau, de permissions ou de domaine : TOUJOURS orienté joueur
  if (
    code.includes("unauthorized-domain") || rawMsg.includes("unauthorized-domain")
  ) {
    return "Le domaine web de l'application n'est pas encore autorisé dans Firebase. Tu peux continuer à jouer sur cet appareil !";
  }
  if (
    code.includes("operation-not-allowed") || rawMsg.includes("operation-not-allowed")
  ) {
    return "Ce mode de connexion doit être activé dans la console Firebase. Tu peux continuer à jouer sur cet appareil !";
  }
  if (
    code.includes("api-key") || rawMsg.includes("api-key") ||
    code.includes("permission") || rawMsg.includes("permission") ||
    code.includes("internal-error") || rawMsg.includes("internal-error") ||
    rawMsg.includes("bad request") || rawMsg.includes("identitytoolkit") ||
    rawMsg.includes("firebase") || rawMsg.includes("network")
  ) {
    return "La synchronisation en ligne est momentanément indisponible. Tu peux continuer ton aventure immédiatement en mode local !";
  }

  // Fallback universel : si le message contient un mot technique, le filtrer
  if (/firebase|api|key|auth\/|token|400|script|server/i.test(rawMsg)) {
    return "La synchronisation en ligne est momentanément indisponible. Tu peux continuer ton aventure immédiatement en mode local !";
  }

  return "Une difficulté est survenue. N'hésite pas à continuer à jouer sur cet appareil !";
}

async function finalizeGoogleUserProfile(user) {
  if (!user || !user.uid) return;
  try {
    const existingCloud = await loadPelerinProfile(user.uid);
    let chosenPseudo = (existingCloud?.profileName || user.displayName || "Pèlerin Google").trim();
    if (chosenPseudo.length < 2) chosenPseudo = `Pèlerin ${user.uid.slice(0, 4)}`;

    if (!existingCloud || !existingCloud.profileName) {
      try {
        const avail = await checkIsPseudoAvailable(chosenPseudo, user.uid);
        if (!avail.available) {
          chosenPseudo = `${chosenPseudo} ${user.uid.slice(0, 4)}`;
        }
        await reservePelerinPseudo(user.uid, chosenPseudo);
      } catch {}

      await syncPelerinProfile(user.uid, {
        profileName: chosenPseudo,
        authProvider: "google"
      });
    }

    if (user.email && (!existingCloud || !existingCloud.welcomeSent)) {
      sendWelcomeEmail(user.email, chosenPseudo, { authProvider: "google" })
        .then((res) => {
          if (res?.success && !res?.simulated) {
            syncPelerinProfile(user.uid, { welcomeSent: true }).catch(() => {});
          }
        })
        .catch(() => {});
    }
  } catch {}
}

/**
 * Connexion réelle avec un compte Google (popup avec repli automatique en redirection si popup/shields bloquent).
 * ZÉRO SIMULATION : authentification Google / Firebase réelle uniquement.
 */
export async function loginWithGoogle({ preferRedirect = false } = {}) {
  const { auth } = getFirebaseServices();
  if (!auth) {
    const err = new Error("Le service de connexion en ligne est momentanément indisponible. Continue en mode local !");
    err.isTranslated = true;
    throw err;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  if (preferRedirect) {
    try {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, String(Date.now()));
      } catch {}
      await signInWithRedirect(auth, provider);
      return { success: true, redirected: true };
    } catch (err) {
      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
      } catch {}
      console.warn("[Pèlerinage Auth] Google redirect error:", err?.code || err?.message);
      const wrapped = new Error(translateAuthError(err));
      wrapped.isTranslated = true;
      wrapped.code = err?.code;
      throw wrapped;
    }
  }

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    // Synchronisation profil en arrière-plan : ne jamais bloquer la connexion Google si Firestore est lent ou filtré
    finalizeGoogleUserProfile(user).catch(() => {});
    return { success: true, user };
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    console.warn("[Pèlerinage Auth] Google popup error:", err?.code || err?.message);
    // Ne basculer automatiquement en redirection que si authDomain est first-party (évite le piège du blocage cookies tiers sur Brave/Safari)
    const shouldFallbackRedirect =
      isSameOriginAuthDomain() &&
      (code.includes("popup-blocked") ||
        code.includes("operation-not-supported-in-this-environment"));
    if (shouldFallbackRedirect && typeof window !== "undefined") {
      try {
        try {
          sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, String(Date.now()));
        } catch {}
        await signInWithRedirect(auth, provider);
        return { success: true, redirected: true };
      } catch {}
    }
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    wrapped.code = err?.code;
    throw wrapped;
  }
}

/**
 * Création réelle de compte pèlerin par Email et Mot de passe
 * Vérifie rigoureusement l'unicité de l'e-mail et du pseudonyme.
 */
export async function registerWithEmailPassword(email, password, displayName) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Veuillez renseigner une adresse e-mail valide.");
  }
  if (!password || password.length < 6) {
    throw new Error("Le mot de passe doit comporter au moins 6 caractères pour protéger votre carnet.");
  }

  const cleanName = (displayName || "").trim();
  if (!cleanName || cleanName.length < 2) {
    throw new Error("Veuillez choisir un nom ou prénom de pèlerin (au moins 2 caractères).");
  }

  // 1. Contrôle strict de l'unicité du nom avant création
  const pseudoCheck = await checkIsPseudoAvailable(cleanName, null);
  if (!pseudoCheck.available) {
    throw new Error(pseudoCheck.reason || "Ce nom de pèlerin est déjà réservé par un autre joueur.");
  }

  const { auth } = getFirebaseServices();
  if (!auth) {
    throw new Error("Le service de connexion en ligne est momentanément indisponible. Continue en mode local !");
  }

  try {
    try {
      auth.languageCode = "fr";
    } catch {}
    // Firebase garantit l'unicité stricte de l'adresse e-mail (rejette tout doublon avec auth/email-already-in-use)
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const user = cred.user;

    try {
      await updateProfile(user, { displayName: cleanName });
    } catch {}

    // 2. Réservation officielle du pseudo unique dans Firestore
    await reservePelerinPseudo(user.uid, cleanName);

    // 3. Initialisation du profil Cloud
    await syncPelerinProfile(user.uid, {
      profileName: cleanName,
      authProvider: "password"
    });

    // 4. Envoi de l'e-mail officiel de vérification Firebase + e-mail de bienvenue avec récapitulatif
    let verificationSent = false;
    try {
      await sendEmailVerification(user);
      verificationSent = true;
    } catch {}

    let welcomeEmailSent = false;
    try {
      const mailRes = await Promise.race([
        sendWelcomeEmail(user.email, cleanName, { authProvider: "password" }),
        new Promise((resolve) => setTimeout(() => resolve({ success: false, timeout: true }), 4500))
      ]);
      welcomeEmailSent = Boolean(mailRes?.success && !mailRes?.simulated);
      if (welcomeEmailSent) {
        syncPelerinProfile(user.uid, { welcomeSent: true }).catch(() => {});
      }
    } catch {}

    return { success: true, user, welcomeEmailSent, verificationSent };
  } catch (err) {
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    wrapped.code = err?.code;
    throw wrapped;
  }
}

/**
 * Connexion réelle avec Email et Mot de passe (ZÉRO mock)
 */
export async function loginWithEmailPassword(email, password) {
  if (!email || !password) {
    const err = new Error("Veuillez remplir votre e-mail et votre mot de passe.");
    err.isTranslated = true;
    throw err;
  }

  const { auth } = getFirebaseServices();
  if (!auth) {
    const err = new Error("Le service de connexion en ligne est momentanément indisponible. Continue en mode local !");
    err.isTranslated = true;
    throw err;
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { success: true, user: cred.user };
  } catch (err) {
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    wrapped.code = err?.code;
    throw wrapped;
  }
}

/**
 * Déconnexion propre du compte pèlerin
 */
export async function logoutPelerin() {
  try {
    localStorage.removeItem("pelerin_active_account");
  } catch {}

  const { auth } = getFirebaseServices();
  if (!auth) return;
  try {
    await signOut(auth);
  } catch {}
}

/**
 * Réinitialisation du mot de passe par courriel (en français, avec lien de confirmation obligatoire par e-mail)
 */
export async function sendPelerinPasswordReset(email, { redirectPath = "/#profil" } = {}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Veuillez saisir l'adresse e-mail valide de votre compte.");
  }

  if (!isFirebaseCloudActive()) {
    return { success: true, simulated: true };
  }

  const { auth } = getFirebaseServices();
  if (!auth) throw new Error("Le service d'authentification n'est pas disponible.");

  try {
    try {
      auth.languageCode = "fr";
    } catch {}
    const safePath = /^\/(?!\/)/.test(String(redirectPath || "")) ? redirectPath : "/#profil";
    const continueOrigin =
      typeof window !== "undefined" &&
      (window.location.origin.startsWith("https://") || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
        ? window.location.origin
        : "https://jeux-eeag.vercel.app";
    try {
      await sendPasswordResetEmail(auth, cleanEmail, {
        url: `${continueOrigin}${safePath}`,
        handleCodeInApp: false
      });
    } catch (firstErr) {
      const firstCode = String(firstErr?.code || "").toLowerCase();
      if (firstCode.includes("unauthorized-continue-uri") || firstCode.includes("invalid-continue-uri")) {
        await sendPasswordResetEmail(auth, cleanEmail);
      } else {
        throw firstErr;
      }
    }
    return { success: true };
  } catch (err) {
    // Anti-énumération : ne jamais révéler si une adresse e-mail existe ou non dans Firebase
    const errCode = String(err?.code || "").toLowerCase();
    if (errCode.includes("user-not-found")) {
      return { success: true };
    }
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    wrapped.code = err?.code;
    throw wrapped;
  }
}

/**
 * Suppression complète et irréversible du compte pèlerin et de toutes ses données Firestore & locales.
 * Exige une ré-authentification récente (mot de passe ou Google) avant toute suppression.
 */
export async function deletePelerinAccountCompletely({ currentPassword = "" } = {}) {
  const { auth, db } = getFirebaseServices();
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) {
    throw new Error("Connecte-toi d'abord à ton compte pour pouvoir le supprimer.");
  }

  const uid = user.uid;
  const hasPasswordProvider = (user.providerData || []).some((p) => p?.providerId === "password");
  const isGoogleProvider = (user.providerData || []).some((p) => p?.providerId === "google.com");

  // 1. Ré-authentification obligatoire AVANT toute suppression de données
  try {
    if (hasPasswordProvider && user.email) {
      if (!currentPassword) {
        const err = new Error("Saisis ton mot de passe actuel pour confirmer la suppression définitive.");
        err.isTranslated = true;
        throw err;
      }
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
    } else if (isGoogleProvider) {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await reauthenticateWithPopup(user, provider);
    } else {
      const err = new Error("Par sécurité, reconnecte-toi d'abord puis relance la suppression de ton compte.");
      err.isTranslated = true;
      throw err;
    }
  } catch (err) {
    if (err?.isTranslated) throw err;
    const code = String(err?.code || "").toLowerCase();
    if (code.includes("wrong-password") || code.includes("invalid-credential")) {
      const wrapped = new Error("Mot de passe incorrect. Aucune donnée n'a été supprimée.");
      wrapped.isTranslated = true;
      throw wrapped;
    }
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    throw wrapped;
  }

  // 2. Effacement irréversible par lots (writeBatch) de toutes les données associées dans Firestore avant deleteUser
  const deletedCounts = { carnet: 0, notifications: 0, tokens: 0, prayers: 0, pseudos: 0, groups: 0, duels: 0, defiJean: 0 };
  if (db) {
    const refsToDelete = [];
    const collectSubcollection = async (subName, counterKey) => {
      const snap = await getDocs(collection(db, "pelerins", uid, subName));
      snap.docs.forEach((d) => {
        refsToDelete.push(d.ref);
        deletedCounts[counterKey] += 1;
      });
    };

    try {
      await Promise.all([
        collectSubcollection("carnet", "carnet"),
        collectSubcollection("notifications", "notifications"),
        collectSubcollection("fcm_tokens", "tokens")
      ]);

      const [pSnap, psSnap, gSnap, dSnap, djSnap] = await Promise.all([
        getDocs(query(collection(db, "prieres"), where("auteurId", "==", uid))),
        getDocs(query(collection(db, "pseudos_enregistres"), where("uid", "==", uid))),
        getDocs(query(collection(db, "groupes_eglise"), where("ownerUid", "==", uid))),
        getDocs(query(collection(db, "duels_bibliques"), where("creatorUid", "==", uid))),
        getDocs(query(collection(db, "classement_defi_jean"), where("uid", "==", uid)))
      ]);

      pSnap.docs.forEach((d) => { refsToDelete.push(d.ref); deletedCounts.prayers += 1; });
      psSnap.docs.forEach((d) => { refsToDelete.push(d.ref); deletedCounts.pseudos += 1; });
      gSnap.docs.forEach((d) => { refsToDelete.push(d.ref); deletedCounts.groups += 1; });
      dSnap.docs.forEach((d) => { refsToDelete.push(d.ref); deletedCounts.duels += 1; });
      djSnap.docs.forEach((d) => { refsToDelete.push(d.ref); deletedCounts.defiJean += 1; });

      refsToDelete.push(doc(db, "classement_pelerins", uid));
      refsToDelete.push(doc(db, "pelerins", uid));

      // Exécution en lots de 450 opérations max (limite Firestore writeBatch = 500)
      for (let i = 0; i < refsToDelete.length; i += 450) {
        const batch = writeBatch(db);
        refsToDelete.slice(i, i + 450).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
    } catch {
      const wrapped = new Error("Impossible d'effacer complètement tes données en ligne (vérifie ta connexion Internet). Ton compte n'a pas encore été supprimé : réessaie dans un instant.");
      wrapped.isTranslated = true;
      throw wrapped;
    }
  }

  // 3. Suppression définitive du compte Firebase Authentication
  try {
    await deleteUser(user);
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    if (code.includes("requires-recent-login")) {
      const wrapped = new Error("Par sécurité, reconnecte-toi puis relance immédiatement la suppression de ton compte.");
      wrapped.isTranslated = true;
      throw wrapped;
    }
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    throw wrapped;
  }

  // 4. Purge totale du stockage local (profil, carnet, groupe, notifications) pour cet utilisateur
  try {
    [
      "pelerinage_profile_" + uid,
      "pelerinage_carnet_" + uid,
      "pelerinage_carnet_local",
      "pelerinage_profile_local",
      "pelerinage_progress",
      "pelerinage_groupe_local",
      "pelerinage_notif_inbox_v2",
      "pelerinage_notif_prefs_v2",
      "pelerin_active_account",
      "pelerinage_welcomed",
      "pelerin_local_uuid"
    ].forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("pelerinage_entered_session_v1");
  } catch {}

  return { success: true, uid, deletedCounts };
}

/**
 * Changement sécurisé du mot de passe depuis la page Profil (avec ré-authentification Firebase)
 */
export async function changePelerinPassword(currentPassword, newPassword) {
  if (!currentPassword || !newPassword) {
    throw new Error("Veuillez saisir votre mot de passe actuel et le nouveau mot de passe.");
  }
  if (String(newPassword).length < 6) {
    throw new Error("Le nouveau mot de passe doit comporter au moins 6 caractères.");
  }
  if (currentPassword === newPassword) {
    throw new Error("Le nouveau mot de passe doit être différent de l'ancien.");
  }
  const { auth } = getFirebaseServices();
  const user = auth?.currentUser;
  if (!user || !user.email) {
    throw new Error("Connecte-toi d'abord à ton compte pour modifier ton mot de passe.");
  }
  const hasPasswordProvider = (user.providerData || []).some((p) => p?.providerId === "password");
  if (!hasPasswordProvider) {
    throw new Error("Ton compte utilise la connexion Google : la sécurité du mot de passe se gère directement dans ton compte Google.");
  }
  try {
    const cred = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, newPassword);
    return { success: true };
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    if (code.includes("wrong-password") || code.includes("invalid-credential")) {
      const wrapped = new Error("Le mot de passe actuel est incorrect.");
      wrapped.isTranslated = true;
      throw wrapped;
    }
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    throw wrapped;
  }
}

/**
 * Envoie un courriel de vérification d'adresse e-mail à l'utilisateur connecté
 */
export async function sendPelerinVerificationEmail() {
  const { auth } = getFirebaseServices();
  const user = auth?.currentUser;
  if (!user) throw new Error("Aucun compte connecté.");
  if (user.emailVerified) return { success: true, alreadyVerified: true };
  try {
    try {
      auth.languageCode = "fr";
    } catch {}
    await sendEmailVerification(user);
    return { success: true };
  } catch (err) {
    const wrapped = new Error(translateAuthError(err));
    wrapped.isTranslated = true;
    throw wrapped;
  }
}

/**
 * Sauvegarde le profil du pèlerin sur le Cloud avec secours LocalStorage
 */
export async function syncPelerinProfile(uid, profileData) {
  const { email, telephone, phone, reservePseudo, oldProfileName, ...safeProfile } = profileData || {};
  try {
    const key = "pelerinage_profile_" + (uid || "local");
    const prevRaw = localStorage.getItem(key);
    const prevParsed = prevRaw ? JSON.parse(prevRaw) : {};
    // Fusion douce pour éviter qu'un objet partiel ({ welcomeSent: true }) n'écrase tout le profil local
    localStorage.setItem(key, JSON.stringify({ ...(prevParsed && typeof prevParsed === "object" ? prevParsed : {}), ...safeProfile }));
  } catch {}

  const { db } = getFirebaseServices();
  if (!db || !uid) return;

  const completedCount = Array.isArray(safeProfile.saved?.completedStages)
    ? safeProfile.saved.completedStages.length
    : 0;
  const capped = typeof safeProfile.xp === "number"
    ? clampScore(completedCount, safeProfile.xp, safeProfile.pearls)
    : null;

  try {
    const ref = doc(db, "pelerins", uid);
    await setDoc(ref, {
      ...safeProfile,
      ...(capped ? capped : {}),
      derniereMiseAJour: serverTimestamp()
    }, { merge: true });

    // Réservation du pseudonyme uniquement sur changement explicite de nom (évite le spam de lectures Firestore)
    if (
      reservePseudo === true &&
      safeProfile.profileName &&
      safeProfile.profileName !== "Ami pèlerin" &&
      safeProfile.profileName !== "Pèlerin"
    ) {
      try {
        await reservePelerinPseudo(uid, safeProfile.profileName, oldProfileName);
      } catch (err) {
        console.warn("Réservation du pseudo :", err.message);
      }
    }

    // Publication sécurisée dans le classement public sans PII (zéro email, zéro données personnelles)
    try {
      const publicRef = doc(db, "classement_pelerins", uid);
      if (!capped) return;
      await setDoc(publicRef, {
        pseudo: String(safeProfile.profileName || "Pèlerin").slice(0, 30),
        xp: capped.xp,
        pearls: capped.pearls,
        stagesValidees: completedCount,
        avatar: safeProfile.avatar || "🌿",
        niveau: safeProfile.niveau || (capped.xp >= 300 ? "Pèlerin zélé" : "Pèlerin de la Parole"),
        derniereMiseAJour: serverTimestamp()
      }, { merge: true });
    } catch {}
  } catch (err) {
    console.warn("Synchronisation Cloud différée :", err.message);
  }
}

/**
 * Charge le profil du pèlerin depuis le Cloud ou le LocalStorage
 */
export async function loadPelerinProfile(uid) {
  let localData = null;
  try {
    const raw = localStorage.getItem("pelerinage_profile_" + (uid || "local"));
    if (raw) localData = JSON.parse(raw);
  } catch {}

  const { db } = getFirebaseServices();
  if (!db || !uid) return localData;

  try {
    const ref = doc(db, "pelerins", uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const cloudData = snap.data();
      // Réconciliation bidirectionnelle sans perte de progrès
      const reconciled = reconcilePelerinData(localData, cloudData);

      // Met à jour UNIQUEMENT le cache local dédié à cet utilisateur (ne jamais polluer les clés invité globales)
      try {
        localStorage.setItem("pelerinage_profile_" + uid, JSON.stringify(reconciled));
      } catch {}

      return reconciled;
    }
  } catch (err) {
    console.warn("Lecture Cloud impossible, utilisation du cache local :", err.message);
  }

  return localData;
}

/**
 * Sauvegarde une prière ou réflexion dans le Carnet Spirituel
 */
export async function saveCarnetNote(uid, note) {
  const notesKey = "pelerinage_carnet_" + (uid || "local");
  let notes = [];
  try {
    notes = JSON.parse(localStorage.getItem(notesKey) || "[]");
  } catch {}

  const updatedNotes = [note, ...notes.filter((n) => n.id !== note.id)];
  try {
    localStorage.setItem(notesKey, JSON.stringify(updatedNotes));
  } catch {}

  const { db } = getFirebaseServices();
  if (!db || !uid) return updatedNotes;

  try {
    const ref = doc(db, "pelerins", uid, "carnet", note.id);
    await setDoc(ref, {
      ...note,
      dateCreation: serverTimestamp()
    }, { merge: true });
  } catch (err) {
    console.warn("Sauvegarde cloud du carnet différée :", err.message);
  }

  return updatedNotes;
}

/**
 * Récupère les prières et réflexions du carnet depuis le cache local
 */
export function getLocalCarnetNotes(uid) {
  try {
    return JSON.parse(localStorage.getItem("pelerinage_carnet_" + (uid || "local")) || "[]");
  } catch {
    return [];
  }
}

/**
 * Charge et réconcilie les notes du Carnet Spirituel depuis Firestore et LocalStorage
 */
export async function loadCarnetNotes(uid) {
  const localUidNotes = getLocalCarnetNotes(uid);
  const localGuestNotes = uid && uid !== "local" ? getLocalCarnetNotes("local") : [];
  const mergedLocal = reconcileCarnetNotes(localUidNotes, localGuestNotes);

  // Purge les notes invitées dès qu'elles ont été rattachées au compte connecté pour éviter toute fuite sur appareil partagé
  if (uid && uid !== "local" && localGuestNotes.length > 0) {
    try {
      localStorage.setItem("pelerinage_carnet_" + uid, JSON.stringify(mergedLocal));
      localStorage.removeItem("pelerinage_carnet_local");
    } catch {}
  }

  const { db } = getFirebaseServices();
  if (!db || !uid || uid === "local") return mergedLocal;

  try {
    const q = query(collection(db, "pelerins", uid, "carnet"), limit(100));
    const snap = await getDocs(q);
    const cloudNotes = snap.empty ? [] : snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const cloudIds = new Set(cloudNotes.map((n) => n.id));
    const reconciled = reconcileCarnetNotes(mergedLocal, cloudNotes);

    // Pousse vers Firestore les notes écrites hors-ligne absentes du cloud
    const pendingToPush = reconciled.filter((n) => n?.id && !cloudIds.has(n.id)).slice(0, 30);
    if (pendingToPush.length > 0) {
      const batch = writeBatch(db);
      pendingToPush.forEach((note) => {
        batch.set(doc(db, "pelerins", uid, "carnet", String(note.id)), { ...note, dateCreation: serverTimestamp() }, { merge: true });
      });
      batch.commit().catch(() => {});
    }

    try {
      localStorage.setItem("pelerinage_carnet_" + uid, JSON.stringify(reconciled));
    } catch {}
    return reconciled;
  } catch (err) {
    console.warn("Lecture Cloud du carnet impossible :", err.message);
  }

  return mergedLocal;
}

const LEGACY_FAKE_PRAYER_IDS = new Set(["p1", "p2", "p3"]);

function readCachedAccountStatuses() {
  try {
    if (typeof localStorage === "undefined") return { blockedUids: {}, hiddenLeaderboardUids: {} };
    const raw = localStorage.getItem("pelerinage_admin_account_statuses_v1");
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      blockedUids: parsed?.blockedUids && typeof parsed.blockedUids === "object" ? parsed.blockedUids : {},
      hiddenLeaderboardUids: parsed?.hiddenLeaderboardUids && typeof parsed.hiddenLeaderboardUids === "object" ? parsed.hiddenLeaderboardUids : {}
    };
  } catch {
    return { blockedUids: {}, hiddenLeaderboardUids: {} };
  }
}

/**
 * Récupère le classement fraternel RÉEL des pèlerins (aucune fausse donnée).
 * Filtre automatiquement les comptes masqués ou bloqués par l'administration (sauf si includeHidden=true).
 */
export async function fetchClassementFraternel({ includeHidden = false } = {}) {
  const { db } = getFirebaseServices();
  if (!db) return [];

  const statuses = readCachedAccountStatuses();

  try {
    const q = query(collection(db, "classement_pelerins"), orderBy("xp", "desc"), limit(50));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs
        .map((docSnap, index) => {
          const d = docSnap.data();
          const xpVal = Number(d.xp) || 0;
          const pearlsVal = Number(d.pearls) || 0;
          const stagesVal = Number(d.stagesValidees) || 0;
          const displayName = d.pseudo || d.profileName || `Pèlerin #${index + 1}`;
          const isHidden = Boolean(d.masque || statuses.hiddenLeaderboardUids[docSnap.id]);
          const isBlocked = Boolean(statuses.blockedUids[docSnap.id]);
          return {
            id: docSnap.id,
            uid: docSnap.id,
            nom: displayName,
            pseudo: displayName,
            points: xpVal,
            xp: xpVal,
            perles: pearlsVal,
            pearls: pearlsVal,
            stagesValidees: stagesVal,
            niveau: d.niveau || "Pèlerin de la Parole",
            avatar: d.avatar || "🌿",
            masque: isHidden,
            blocked: isBlocked
          };
        })
        .filter((entry) => includeHidden || (!entry.masque && !entry.blocked));
    }
  } catch {
    // Hors-ligne ou collection encore vide : renvoyer une liste vide authentique (zéro fausse donnée)
  }

  return [];
}

/**
 * Récupère les prières RÉELLES du mur communautaire (supprime les anciennes prières de démonstration p1..p3).
 */
export async function fetchCommunityPrayers({ includeHidden = false } = {}) {
  const { db } = getFirebaseServices();
  const reported = getReportedPrayerIds();

  let localPrayers = [];
  try {
    const raw = localStorage.getItem("pelerinage_prieres_communaute");
    if (raw) {
      const parsed = JSON.parse(raw);
      const cleaned = (Array.isArray(parsed) ? parsed : []).filter((p) => p && !LEGACY_FAKE_PRAYER_IDS.has(String(p.id)));
      if (cleaned.length !== (Array.isArray(parsed) ? parsed.length : 0)) {
        localStorage.setItem("pelerinage_prieres_communaute", JSON.stringify(cleaned));
      }
      localPrayers = cleaned.filter((p) => includeHidden || (!reported.includes(p.id) && !p.masque));
    }
  } catch {}

  if (!db) return localPrayers;

  try {
    const q = query(collection(db, "prieres"), orderBy("dateCreation", "desc"), limit(50));
    const snap = await getDocs(q);
    const cloudPrayers = snap.docs
      .map((d) => ({
        id: d.id,
        ...d.data()
      }))
      .filter((p) => !LEGACY_FAKE_PRAYER_IDS.has(String(p.id)))
      .filter((p) => includeHidden || (!reported.includes(p.id) && !p.masque));

    if (includeHidden) return cloudPrayers;

    // Réconciliation intelligente des prières réelles
    const hiddenCloudIds = new Set(
      snap.docs.filter((d) => d.data()?.masque === true).map((d) => d.id)
    );
    const filteredLocal = localPrayers.filter((p) => !hiddenCloudIds.has(p.id));
    return reconcilePrayers(filteredLocal, cloudPrayers);
  } catch {
    // Repli sur le stockage local
  }

  return localPrayers;
}

/**
 * Publie une intention de prière ou gratitude sur le mur
 */
export async function addCommunityPrayer(prayer) {
  const { db, auth } = getFirebaseServices();
  const currentUser = auth?.currentUser || null;
  const prayerItem = {
    ...prayer,
    // L'identifiant vient toujours de Firebase Auth, jamais des données du formulaire.
    ...(currentUser?.uid ? { auteurId: currentUser.uid } : {}),
    soutiens: 1,
    signaux: 0,
    masque: false,
    supporterUids: currentUser?.uid ? [currentUser.uid] : [],
    reporterUids: [],
    dateCreation: new Date().toISOString()
  };
  if (!currentUser?.uid) {
    delete prayerItem.auteurId;
  }

  // Sauvegarde locale instantanée
  let localPrayers = [];
  try {
    localPrayers = JSON.parse(localStorage.getItem("pelerinage_prieres_communaute") || "[]");
    localPrayers = [prayerItem, ...localPrayers];
    localStorage.setItem("pelerinage_prieres_communaute", JSON.stringify(localPrayers));
  } catch {}

  // Sans session Firebase authentifiée, la prière reste locale.
  // Firestore exige request.auth.uid == auteurId à la création.
  if (!db || !currentUser?.uid) return localPrayers;

  try {
    const ref = doc(db, "prieres", prayer.id);
    await setDoc(ref, {
      ...prayerItem,
      dateCreation: serverTimestamp()
    });
  } catch {}

  return localPrayers;
}

/**
 * Soutient une prière en un clic (« Je prie avec toi 🕊️ ») — Transaction atomique (1 soutien max / compte)
 */
export async function supportCommunityPrayer(prayerId) {
  const { db, auth } = getFirebaseServices();
  const uid = auth?.currentUser?.uid;
  const actorKey = uid || getLocalPilgrimId();
  let localPrayers = [];
  try {
    localPrayers = JSON.parse(localStorage.getItem("pelerinage_prieres_communaute") || "[]");
    localPrayers = localPrayers.map((p) => {
      if (p.id !== prayerId) return p;
      const existingSupporters = Array.isArray(p.supporterUids) ? p.supporterUids : [];
      if (existingSupporters.includes(actorKey)) return p;
      return {
        ...p,
        soutiens: (Number(p.soutiens) || 0) + 1,
        supporterUids: [...existingSupporters, actorKey]
      };
    });
    localStorage.setItem("pelerinage_prieres_communaute", JSON.stringify(localPrayers));
  } catch {}
  if (db && uid && prayerId) {
    try {
      const ref = doc(db, "prieres", prayerId);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const supporters = Array.isArray(data.supporterUids) ? data.supporterUids : [];
        if (supporters.includes(uid)) return;
        tx.update(ref, {
          soutiens: (Number(data.soutiens) || 0) + 1,
          supporterUids: [...supporters, uid]
        });
      });
    } catch {}
  }

  return localPrayers;
}

/**
 * Signale un abus ou contenu inapproprié sur le mur de prières (1 signalement max / compte via transaction)
 * Masque immédiatement le message pour l'utilisateur et alerte le serveur.
 */
export async function flagCommunityPrayer(prayerId) {
  reportPrayerLocally(prayerId);

  let localPrayers = [];
  try {
    const raw = localStorage.getItem("pelerinage_prieres_communaute");
    if (raw) {
      localPrayers = JSON.parse(raw).filter((p) => p.id !== prayerId);
      localStorage.setItem("pelerinage_prieres_communaute", JSON.stringify(localPrayers));
    }
  } catch {}

  const { db, auth } = getFirebaseServices();
  const uid = auth?.currentUser?.uid;
  if (db && uid && prayerId) {
    try {
      const ref = doc(db, "prieres", prayerId);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const reporters = Array.isArray(data.reporterUids) ? data.reporterUids : [];
        if (reporters.includes(uid)) return;
        const newCount = (Number(data.signaux) || 0) + 1;
        tx.update(ref, {
          signaux: newCount,
          masque: newCount >= 3,
          reporterUids: [...reporters, uid]
        });
      });
    } catch {}
  }

  return await fetchCommunityPrayers();
}

