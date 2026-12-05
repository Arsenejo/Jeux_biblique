import React, { useState, useEffect } from "react";
import { ShieldCheck, MailCheck, CheckCircle2, RefreshCw, Eye, EyeOff, Lock, Trash2, AlertTriangle } from "lucide-react";
import {
  sendPelerinPasswordReset,
  sendPelerinVerificationEmail,
  deletePelerinAccountCompletely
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
  onAccountDeleted,
  notify
}) {
  const [form, setForm] = useState(() => sanitizeProfileDetails(profileDetails));

  useEffect(() => {
    setForm(sanitizeProfileDetails(profileDetails));
  }, [profileDetails]);
  const [savedFeedback, setSavedFeedback] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Réinitialisation / modification sécurisée par confirmation e-mail obligatoire
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");

  // Suppression définitive du compte
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePwd, setShowDeletePwd] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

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

  const handleResetByEmail = async () => {
    if (!user.email) return;
    setPwdError("");
    setPwdSuccess("");
    setPwdBusy(true);
    try {
      await sendPelerinPasswordReset(user.email, { redirectPath: "/#profil" });
      setPwdSuccess(
        `✉️ Confirmation envoyée à ${user.email} ! Ouvre ta boîte de réception (et vérifie aussi tes spams / courriers indésirables), puis clique sur le lien sécurisé pour modifier ton mot de passe.`
      );
      notify?.("Lien de confirmation envoyé dans ta boîte e-mail ✉️");
    } catch (err) {
      setPwdError(err?.message || "Impossible d'envoyer le lien de confirmation.");
    } finally {
      setPwdBusy(false);
    }
  };

  const handlePermanentDelete = async (e) => {
    e.preventDefault();
    setDeleteError("");
    if (deleteConfirmText.trim().toUpperCase() !== "SUPPRIMER") {
      setDeleteError("Écris exactement le mot SUPPRIMER dans le champ de confirmation.");
      return;
    }
    if (hasPasswordProvider && !deletePassword) {
      setDeleteError("Saisis ton mot de passe actuel pour confirmer ton identité.");
      return;
    }
    setDeleteBusy(true);
    try {
      await deletePelerinAccountCompletely({ currentPassword: deletePassword });
      setDeletePassword("");
      setDeleteConfirmText("");
      setDeleteOpen(false);
      onAccountDeleted?.();
    } catch (err) {
      setDeleteError(err?.message || "Impossible de supprimer le compte pour le moment.");
    } finally {
      setDeleteBusy(false);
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
                aria-label={`Choisir l'emblème ${av}`}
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
          <p role="status" className="profile-feedback-success" style={{ fontSize: 13, margin: "10px 0 0" }}>{savedFeedback}</p>
        )}

        <div style={{ marginTop: 14 }}>
          <button type="submit" className="primary-button">
            <ShieldCheck size={16} />
            <span>Enregistrer mes informations</span>
          </button>
        </div>
      </form>

      {/* 2. SÉCURITÉ & MODIFICATION DU MOT DE PASSE AVEC CONFIRMATION PAR E-MAIL OBLIGATOIRE */}
      <div className="feature-card profile-details-card">
        <div>
          <span className="eyebrow"><Lock size={13} /> SÉCURITÉ DU COMPTE</span>
          <h2 style={{ margin: "6px 0 4px", fontSize: 18 }}>Mot de passe &amp; confirmation par e-mail</h2>
        </div>

        {hasPasswordProvider ? (
          <>
            <p className="muted" style={{ fontSize: 13, margin: "6px 0 12px", lineHeight: 1.55 }}>
              Par mesure de sécurité, toute modification de ton mot de passe (ou en cas d'oubli) nécessite une <strong>confirmation dans ta boîte e-mail</strong> ({user.email}). Clique ci-dessous pour recevoir ton lien sécurisé personnel.
            </p>

            <button
              type="button"
              className="primary-button"
              onClick={handleResetByEmail}
              disabled={pwdBusy}
            >
              {pwdBusy ? <RefreshCw size={15} className="spin-icon" /> : <MailCheck size={15} />}
              <span>{pwdBusy ? "Envoi de la confirmation…" : "Recevoir le lien de confirmation par e-mail pour changer mon mot de passe"}</span>
            </button>
          </>
        ) : (
          <p className="muted" style={{ fontSize: 13, margin: "6px 0 0" }}>
            Ton compte est connecté en 1 clic via <strong>Google</strong> ({user.email}). La protection et la modification de ton mot de passe sont gérées directement par la sécurité de ton compte Google.
          </p>
        )}

        {pwdError && <p role="alert" className="profile-feedback-error" style={{ fontSize: 13, margin: "10px 0 0" }}>⚠️ {pwdError}</p>}
        {pwdSuccess && <p role="status" className="profile-feedback-success" style={{ fontSize: 13, margin: "10px 0 0" }}>{pwdSuccess}</p>}
      </div>

      {/* 3. ZONE SENSIBLE : SUPPRESSION IRRÉVERSIBLE DU COMPTE ET DE TOUTES LES DONNÉES */}
      <div className="feature-card profile-details-card profile-danger-zone">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="eyebrow danger-zone-eyebrow">
              <AlertTriangle size={13} /> ZONE SENSIBLE · ACTION IRRÉVERSIBLE
            </span>
            <h2 className="danger-zone-title">Supprimer définitivement mon compte</h2>
            <p className="muted" style={{ fontSize: 12.5, margin: 0, lineHeight: 1.5 }}>
              Efface définitivement ton compte, ton parcours, tes niveaux, tes versets, ton carnet spirituel, tes prières, ton classement et ton pseudonyme.
            </p>
          </div>
          <button
            type="button"
            className="danger-outline-btn"
            onClick={() => {
              setDeleteOpen((o) => !o);
              setDeleteError("");
              setDeleteConfirmText("");
              setDeletePassword("");
            }}
          >
            <Trash2 size={15} />
            <span>{deleteOpen ? "Annuler" : "Supprimer mon compte"}</span>
          </button>
        </div>

        {deleteOpen && (
          <form onSubmit={handlePermanentDelete} className="delete-account-form">
            <div className="delete-account-warning">
              <strong>⚠️ Attention : cette suppression est totale et irréversible.</strong>
              <ul>
                <li>Tout ton parcours (272 étapes, niveaux, XP, perles, récompenses et versets) sera détruit.</li>
                <li>Ton carnet spirituel, tes prières publiées, tes groupes créés et ton rang au classement seront effacés.</li>
                <li>Ton compte et ton adresse e-mail ({user.email}) seront supprimés définitivement de l'application.</li>
              </ul>
            </div>

            {hasPasswordProvider && (
              <label className="profile-field-block">
                <span className="profile-field-label">Confirme ton mot de passe actuel</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type={showDeletePwd ? "text" : "password"}
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Ton mot de passe actuel"
                    style={{ flex: 1 }}
                    required
                  />
                  <button
                    type="button"
                    className="secondary-button"
                    style={{ padding: "8px 12px", fontSize: 12 }}
                    aria-label={showDeletePwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    onClick={() => setShowDeletePwd((s) => !s)}
                  >
                    {showDeletePwd ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                  </button>
                </div>
              </label>
            )}

            {!hasPasswordProvider && isGoogleProvider && (
              <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
                Une fenêtre Google rapide s'ouvrira pour confirmer ton identité avant l'effacement définitif.
              </p>
            )}

            <label className="profile-field-block">
              <span className="profile-field-label">Tape <strong>SUPPRIMER</strong> pour confirmer l'effacement irréversible</span>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Écris SUPPRIMER en majuscules"
                autoComplete="off"
                required
              />
            </label>

            {deleteError && (
              <p className="danger-zone-error">⚠️ {deleteError}</p>
            )}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="submit"
                className="danger-solid-btn"
                disabled={deleteBusy || deleteConfirmText.trim().toUpperCase() !== "SUPPRIMER"}
              >
                {deleteBusy ? <RefreshCw size={15} className="spin-icon" /> : <Trash2 size={15} />}
                <span>{deleteBusy ? "Suppression définitive en cours…" : "Oui, supprimer définitivement mon compte"}</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                style={{ padding: "10px 14px", fontSize: 13 }}
                onClick={() => setDeleteOpen(false)}
                disabled={deleteBusy}
              >
                Conserver mon compte
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

