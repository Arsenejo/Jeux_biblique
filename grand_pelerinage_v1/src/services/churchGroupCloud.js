/**
 * PHASE 6 — Synchronisation Cloud Firestore des Groupes d'Église & Défis Collectifs
 * Préserve la compatibilité avec churchGroup.js local en mode hors-ligne.
 */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  runTransaction,
  increment,
  collection,
  getDocs,
  query,
  limit,
  serverTimestamp
} from "firebase/firestore";
import { getFirebaseServices } from "./firebase.js";
import { normalizeGroupCode, saveGroup, loadGroup } from "./churchGroup.js";

export const COLLECTIVE_CHALLENGES = [
  { id: "col-read-jean", titre: "Lire ensemble l'Évangile de Jean", icone: "📖", objectif: 21, unite: "chapitres lus" },
  { id: "col-memo-10", titre: "Mémoriser 10 versets ensemble", icone: "🌱", objectif: 10, unite: "versets ancrés" },
  { id: "col-games-100", titre: "Réaliser 100 parties collectives", icone: "🎮", objectif: 100, unite: "parties jouées" },
  { id: "col-path-1", titre: "Terminer une époque biblique en équipe", icone: "🗺️", objectif: 10, unite: "étapes validées" }
];

function generateRandomGroupCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    return code;
  }
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export async function createCloudChurchGroup({ nom = "Assemblée de la Grâce — Issia", ownerName = "Responsable", uid = null } = {}) {
  const { db, auth } = getFirebaseServices();
  const currentUid = auth?.currentUser?.uid || uid;

  let code = generateRandomGroupCode();
  if (db && currentUid) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        const existing = await getDoc(doc(db, "groupes_eglise", code));
        if (!existing.exists()) break;
        code = generateRandomGroupCode();
      } catch {
        break;
      }
    }
  }

  const cleanName = String(nom || "Groupe d'Église").trim().slice(0, 50) || "Groupe d'Église";
  const cleanOwner = String(ownerName || "Responsable").trim().slice(0, 30) || "Responsable";
  const record = {
    code,
    nom: cleanName,
    ownerUid: currentUid || "local",
    ownerName: cleanOwner,
    createdAt: Date.now(),
    members: [{ name: cleanOwner, uid: currentUid || "local", role: "responsable", xp: 0, memorized: 0 }],
    challengeProgress: {
      "col-read-jean": 0,
      "col-memo-10": 0,
      "col-games-100": 0,
      "col-path-1": 0
    },
    weekDone: {}
  };

  saveGroup(record);

  if (db && currentUid) {
    try {
      await setDoc(doc(db, "groupes_eglise", code), {
        ...record,
        ownerUid: currentUid,
        updatedAt: serverTimestamp()
      });
    } catch {}
  }

  return record;
}

export async function joinCloudChurchGroup({ code, memberName = "Pèlerin", memberStats = {} }) {
  const clean = normalizeGroupCode(code);
  if (clean.length !== 6) {
    return { ok: false, error: "Le code d'invitation comporte exactement 6 caractères." };
  }

  const { db, auth } = getFirebaseServices();
  const currentUid = auth?.currentUser?.uid || null;
  const cleanMemberName = String(memberName || "Pèlerin").trim().slice(0, 30) || "Pèlerin";
  let remoteGroup = null;

  if (db && currentUid) {
    try {
      const ref = doc(db, "groupes_eglise", clean);
      remoteGroup = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return null;
        const data = snap.data();
        const existingMembers = Array.isArray(data.members) ? data.members : [];
        const already = existingMembers.some((m) => m.uid && m.uid === currentUid);
        if (!already && existingMembers.length >= 50) {
          throw Object.assign(new Error("Ce groupe a atteint sa capacité maximale de 50 membres."), { isCapacityError: true });
        }
        const updatedMembers = already
          ? existingMembers.map((m) =>
              m.uid && m.uid === currentUid
                ? { ...m, uid: currentUid, name: cleanMemberName, xp: memberStats.xp || m.xp || 0, memorized: memberStats.memorized || m.memorized || 0 }
                : m
            )
          : [...existingMembers, { uid: currentUid, name: cleanMemberName, role: "membre", xp: memberStats.xp || 0, memorized: memberStats.memorized || 0 }];

        tx.update(ref, { members: updatedMembers, updatedAt: serverTimestamp() });
        return { ...data, members: updatedMembers };
      });
    } catch (err) {
      if (err?.isCapacityError) {
        return { ok: false, error: err.message };
      }
    }
  }

  const groupRecord = remoteGroup || {
    code: clean,
    nom: `Groupe ${clean}`,
    ownerUid: currentUid || "local",
    createdAt: Date.now(),
    members: [{ uid: currentUid || "local", name: cleanMemberName, role: "membre", xp: memberStats.xp || 0, memorized: memberStats.memorized || 0 }],
    challengeProgress: { "col-read-jean": 0, "col-memo-10": 0, "col-games-100": 0, "col-path-1": 0 },
    weekDone: {}
  };

  saveGroup(groupRecord);
  return { ok: true, group: groupRecord, syncedCloud: Boolean(remoteGroup) };
}

export async function contributeCollectiveChallenge(challengeId, amount = 1) {
  const current = loadGroup();
  // Ne jamais écraser un groupe partagé par défaut si le joueur n'appartient à aucun groupe
  if (!current || !current.code || current.code.length !== 6) {
    return null;
  }

  const safeDelta = Math.min(5, Math.max(1, Number(amount) || 1));
  const prevProgress = current.challengeProgress && typeof current.challengeProgress === "object" ? current.challengeProgress : {};
  const nextCount = Math.max(0, (Number(prevProgress[challengeId]) || 0) + safeDelta);
  const updated = {
    ...current,
    challengeProgress: {
      ...prevProgress,
      [challengeId]: nextCount
    }
  };
  saveGroup(updated);

  const { db, auth } = getFirebaseServices();
  if (db && auth?.currentUser?.uid) {
    try {
      await updateDoc(doc(db, "groupes_eglise", updated.code), {
        [`challengeProgress.${challengeId}`]: increment(safeDelta),
        updatedAt: serverTimestamp()
      });
    } catch {}
  }
  return updated;
}

export async function fetchCloudGroupsOverview() {
  const { db, auth } = getFirebaseServices();
  if (!db || !auth?.currentUser?.uid) return [];
  try {
    const snap = await getDocs(query(collection(db, "groupes_eglise"), limit(20)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    return [];
  }
}
