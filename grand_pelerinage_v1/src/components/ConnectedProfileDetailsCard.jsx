import React, { useState } from "react";
import { ShieldCheck, KeyRound, MailCheck, CheckCircle2, RefreshCw, Eye, EyeOff, Lock } from "lucide-react";
import {
  changePelerinPassword,
  sendPelerinPasswordReset,
  sendPelerinVerificationEmail
} from "../services/firebase";

export const PILGRIM_AVATARS = ["🌿", "🕊️", "📖", "☀️", "🦁", "🐑", "⚓", "👑", "🔥", "⭐", "🌾", "🏛️"];

export const DEFAULT_PROFILE_DETAILS = {
  avatar: "🌿",
  fullName: "",
  churchLocal: "",
  city: "",
  ageGroup: "adulte",
  favoriteVerse: "",
  dailyGoal: "10 min",
  bio: ""
};

export function sanitizeProfileDetails(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const scrubContacts = (v) =>
    String(v ?? "")
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
      .replace(/(?:https?:\/\/|www\.)\S+/gi, "")
      .replace(/(?:(?:\+|00)\d{1,3}[\s.-]*)?(?:0|\(0\))[\s.-]*[1-9](?:[\s.-]*\d{2}){4}|\b\d{8,12}\b/g, "");
  const cleanText = (v, max) => scrubContacts(v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  const avatar = PILGRIM_AVATARS.includes(src.avatar) ? src.avatar : DEFAULT_PROFILE_DETAILS.avatar;
  const ageGroup = ["junior", "jeune", "adulte", "responsable"].includes(src.ageGroup) ? src.ageGroup : "adulte";
  const dailyGoal = ["5 min", "10 min", "15 min", "30 min"].includes(src.dailyGoal) ? src.dailyGoal : "10 min";
  return {
    avatar,
    fullName: cleanText(src.fullName, 70),
    churchLocal: cleanText(src.churchLocal, 100),
    city: cleanText(src.city, 70),
    ageGroup,
    favoriteVerse: cleanText(src.favoriteVerse, 140),
    dailyGoal,
    bio: cleanText(src.bio, 240)
  };
}

/**
 * Carte complète des informations personnelles et sécurité du Pèlerin connecté (onglet Profil).
 */
export default function ConnectedProfileDetailsCard({
  user,
  profileDetails = DEFAULT_PROFILE_DETAILS,
  onSaveDetails,
  notify
}) {
  const [form, setForm] = useState(() => sanitizeProfileDetails(profileDetails));
  const [savedFeedback, setSavedFeedback] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Changement de mot de passe
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");

  if (!user || user.isAnonymous) return null;

  const hasPasswordProvider = (user.providerData || []).some((p) => p?.providerId === "password");
  const isGoogleProvider = (user.providerData || []).some((p) => p?.providerId === "google.com");
  const createdDate = user.metadata?.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    : null;

  const handleSaveForm = (e) => {
    e.preventDefault();
    const cleaned = sanitizeProfileDetails(form);
    setForm(cleaned);
    onSaveDetails?.(cleaned);
    setSavedFeedback("✅ Tes informations de profil ont été enregistrées et synchronisées !");
    notify?.("Profil mis à jour et synchronisé sur tous tes appareils ✨");
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError("");
    setPwdSuccess("");
    if (!currentPwd || !newPwd) {
      setPwdError("Remplis ton mot de passe actuel et le nouveau mot de passe.");
      return;
    }
    if (newPwd.length < 6) {
      setPwdError("Le nouveau mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    setPwdBusy(true);
    try {
      await changePelerinPassword(currentPwd, newPwd);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
      setPwdSuccess("✅ Ton mot de passe a été modifié avec succès !");
      notify?.("Mot de passe mis à jour avec succès 🔐");
    } catch (err) {
      setPwdError(err?.message || "Impossible de modifier le mot de passe pour le moment.");
    } finally {
      setPwdBusy(false);
    }
  };

  const handleResetByEmail = async () => {
    if (!user.email) return;
    setPwdError("");
    setPwdSuccess("");
    setPwdBusy(true);
    try {
      await sendPelerinPasswordReset(user.email);
      setPwdSuccess(`✉️ Un lien de réinitialisation a été envoyé à ${user.email} (vérifie aussi tes spams).`);
      notify?.("Lien de réinitialisation de mot de passe envoyé par e-mail ✉️");
    } catch (err) {
      setPwdError(err?.message || "Impossible d'envoyer le lien de réinitialisation.");
    } finally {
      setPwdBusy(false);
    }
  };

  const handleVerifyEmail = async () => {
    setVerifyBusy(true);
    try {
      const res = await sendPelerinVerificationEmail();
      if (res?.alreadyVerified) {
        notify?.("Ton adresse e-mail est déjà vérifiée ✓");
      } else {
        notify?.(`✉️ Courriel de vérification envoyé à ${user.email} !`);
      }
    } catch (err) {
      notify?.(err?.message || "Impossible d'envoyer l'e-mail de vérification.");
    } finally {
      setVerifyBusy(false);
    }
  };

  return (
    <div className="profile-details-stack">
      {/* 1. COMPTE & INFORMATIONS PERSONNELLES COMPLÈTES */}
      <form className="feature-card profile-details-card" onSubmit={handleSaveForm}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          <div>
            <span className="eyebrow">MON IDENTITÉ DE PÈLERIN</span>
            <h2 style={{ margin: "6px 0 0", fontSize: 19 }}>Mes informations personnelles</h2>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {user.emailVerified ? (
              <span className="pill" style={{ background: "#dcfce7", color: "#15803d", fontSize: 11.5 }}>
                <CheckCircle2 size={12} style={{ verticalAlign: "middle", marginRight: 4 }} /> E-mail vérifié
              </span>
            ) : user.email ? (
              <button type="button" className="secondary-button" style={{ padding: "5px 10px", fontSize: 11.5 }} onClick={handleVerifyEmail} disabled={verifyBusy}>
                {verifyBusy ? <RefreshCw size={12} className="spin-icon" /> : <MailCheck size={12} />}
                <span>Vérifier mon e-mail</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Informations de connexion en lecture seule */}
        <div className="profile-account-meta">
          <div>
            <small>Adresse e-mail de connexion</small>
            <strong>{user.email || "Non renseignée"}</strong>
          </div>
          <div>
            <small>Méthode d'accès</small>
            <strong>{isGoogleProvider && hasPasswordProvider ? "Google & E-mail" : isGoogleProvider ? "Compte Google" : "E-mail & Mot de passe"}</strong>
          </div>
          {createdDate && (
            <div>
              <small>Membre depuis</small>
              <strong>{createdDate}</strong>
            </div>
          )}
        </div>

        {/* Sélecteur d'avatar spirituel */}
        <div style={{ margin: "14px 0" }}>
          <label className="profile-field-label">Choisis ton emblème / avatar spirituel</label>
          <div className="profile-avatar-picker" role="group" aria-label="Choisir un avatar">
            {PILGRIM_AVATARS.map((av) => (
              <button
                key={av}
                type="button"
                className={`profile-avatar-choice ${form.avatar === av ? "active" : ""}`}
                aria-pressed={form.avatar === av}
                onClick={() => {
                  setForm((prev) => ({ ...prev, avatar: av }));
                  setSavedFeedback("");
                }}
              >
                {av}
              </button>
            ))}
          </div>
        </div>

        <div className="profile-form-grid">
          <label className="profile-field-block">
            <span className="profile-field-label">Prénom &amp; Nom complet</span>
            <input
              type="text"
              value={form.fullName}
              maxLength={70}
              onChange={(e) => { setForm({ ...form, fullName: e.target.value }); setSavedFeedback(""); }}
              placeholder="Ex. Kouassi Jean-Marc"
            />
          </label>

          <label className="profile-field-block">
            <span className="profile-field-label">Ville &amp; Pays</span>
            <input
              type="text"
              value={form.city}
              maxLength={70}
              onChange={(e) => { setForm({ ...form, city: e.target.value }); setSavedFeedback(""); }}
              placeholder="Ex. Issia, Côte d'Ivoire"
            />
          </label>

          <label className="profile-field-block">
            <span className="profile-field-label">Église locale / Assemblée</span>
            <input
              type="text"
              value={form.churchLocal}
              maxLength={100}
              onChange={(e) => { setForm({ ...form, churchLocal: e.target.value }); setSavedFeedback(""); }}
              placeholder="Ex. Église Évangélique Assemblée de la Grâce"
            />
          </label>

          <label className="profile-field-block">
            <span className="profile-field-label">Profil / Tranche d'âge</span>
            <select
              value={form.ageGroup}
              onChange={(e) => { setForm({ ...form, ageGroup: e.target.value }); setSavedFeedback(""); }}
            >
              <option value="junior">🌱 Enfant / Junior</option>
              <option value="jeune">🔥 Jeune / Étudiant</option>
              <option value="adulte">🌿 Adulte / Famille</option>
              <option value="responsable">📖 Moniteur / Responsable d'église</option>
            </select>
          </label>

          <label className="profile-field-block">
            <span className="profile-field-label">Verset préféré (LSG 1910)</span>
            <input
              type="text"
              value={form.favoriteVerse}
              maxLength={140}
              onChange={(e) => { setForm({ ...form, favoriteVerse: e.target.value }); setSavedFeedback(""); }}
              placeholder="Ex. Psaume 23:1 — L'Éternel est mon berger"
            />
          </label>

          <label className="profile-field-block">
            <span className="profile-field-label">Objectif quotidien dans la Parole</span>
            <select
              value={form.dailyGoal}
              onChange={(e) => { setForm({ ...form, dailyGoal: e.target.value }); setSavedFeedback(""); }}
            >
              <option value="5 min">⏱️ 5 minutes / jour (Douceur)</option>
              <option value="10 min">⏱️ 10 minutes / jour (Équilibre)</option>
              <option value="15 min">⏱️ 15 minutes / jour (Approfondissement)</option>
              <option value="30 min">⏱️ 30 minutes / jour (Étude soutenue)</option>
            </select>
          </label>
        </div>

        <label className="profile-field-block" style={{ marginTop: 10 }}>
          <span className="profile-field-label">Courte bio ou témoignage spirituel</span>
          <textarea
            rows={2}
            value={form.bio}
            maxLength={240}
            onChange={(e) => { setForm({ ...form, bio: e.target.value }); setSavedFeedback(""); }}
            placeholder="Partage ce que tu aimes découvrir dans la Parole de Dieu…"
          />
        </label>

        {savedFeedback && (
          <p style={{ color: "#15803d", fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{savedFeedback}</p>
        )}

        <div style={{ marginTop: 14 }}>
          <button type="submit" className="primary-button">
            <ShieldCheck size={16} />
            <span>Enregistrer mes informations</span>
          </button>
        </div>
      </form>

      {/* 2. SÉCURITÉ & CHANGEMENT / RÉINITIALISATION DU MOT DE PASSE */}
      <div className="feature-card profile-details-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div>
            <span className="eyebrow"><Lock size={13} /> SÉCURITÉ DU COMPTE</span>
            <h2 style={{ margin: "6px 0 4px", fontSize: 18 }}>Mot de passe &amp; accès</h2>
          </div>
          {hasPasswordProvider && (
            <button
              type="button"
              className="secondary-button"
              style={{ padding: "8px 12px", fontSize: 12.5 }}
              onClick={() => {
                setPwdOpen((o) => !o);
                setPwdError("");
                setPwdSuccess("");
              }}
            >
              <KeyRound size={14} />
              <span>{pwdOpen ? "Fermer le formulaire" : "Changer mon mot de passe"}</span>
            </button>
          )}
        </div>

        {hasPasswordProvider ? (
          <>
            <p className="muted" style={{ fontSize: 13, margin: "6px 0 12px" }}>
              Tu peux modifier ton mot de passe directement ici ou recevoir un lien sécurisé par e-mail en cas d'oubli.
            </p>

            {pwdOpen && (
              <form onSubmit={handleChangePassword} style={{ display: "grid", gap: 10, marginBottom: 12 }}>
                <label className="profile-field-block">
                  <span className="profile-field-label">Mot de passe actuel</span>
                  <input
                    type={showPwd ? "text" : "password"}
                    autoComplete="current-password"
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    placeholder="Ton mot de passe actuel"
                  />
                </label>
                <div className="profile-form-grid">
                  <label className="profile-field-block">
                    <span className="profile-field-label">Nouveau mot de passe (min. 6 car.)</span>
                    <input
                      type={showPwd ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      placeholder="Nouveau mot de passe"
                    />
                  </label>
                  <label className="profile-field-block">
                    <span className="profile-field-label">Confirmer le nouveau mot de passe</span>
                    <input
                      type={showPwd ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      placeholder="Répète le nouveau mot de passe"
                    />
                  </label>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <button type="submit" className="primary-button" disabled={pwdBusy}>
                    {pwdBusy ? <RefreshCw size={15} className="spin-icon" /> : <KeyRound size={15} />}
                    <span>Valider le nouveau mot de passe</span>
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    style={{ padding: "8px 12px", fontSize: 12 }}
                    onClick={() => setShowPwd((s) => !s)}
                  >
                    {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showPwd ? "Masquer" : "Afficher"}</span>
                  </button>
                </div>
              </form>
            )}

            <button
              type="button"
              className="secondary-button"
              style={{ padding: "8px 14px", fontSize: 12.5 }}
              onClick={handleResetByEmail}
              disabled={pwdBusy}
            >
              <MailCheck size={14} />
              <span>Mot de passe oublié ? Recevoir un lien de réinitialisation par e-mail</span>
            </button>
          </>
        ) : (
          <p className="muted" style={{ fontSize: 13, margin: "6px 0 0" }}>
            Ton compte est connecté en 1 clic via <strong>Google</strong> ({user.email}). La protection et la modification de ton mot de passe sont gérées directement par la sécurité de ton compte Google.
          </p>
        )}

        {pwdError && <p style={{ color: "#dc2626", fontSize: 13, fontWeight: 600, margin: "10px 0 0" }}>⚠️ {pwdError}</p>}
        {pwdSuccess && <p style={{ color: "#15803d", fontSize: 13, fontWeight: 600, margin: "10px 0 0" }}>{pwdSuccess}</p>}
      </div>
    </div>
  );
}

