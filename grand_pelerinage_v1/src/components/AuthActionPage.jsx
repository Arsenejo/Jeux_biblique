import React, { useEffect, useState } from "react";
import { verifyPasswordResetCode, confirmPasswordReset, applyActionCode } from "firebase/auth";
import { getFirebaseServices } from "../services/firebase.js";

/**
 * Page d'action Firebase Auth personnalisée (/auth/action) :
 * - Réinitialisation de mot de passe (mode=resetPassword)
 * - Vérification d'adresse e-mail (mode=verifyEmail)
 */
export default function AuthActionPage({ onDone }) {
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const mode = params.get("mode") || "";
  const oobCode = params.get("oobCode") || "";
  const rawContinue = params.get("continueUrl") || "";

  const [status, setStatus] = useState("loading"); // loading | ready | success | error
  const [accountEmail, setAccountEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const safeReturnPath = (() => {
    try {
      if (rawContinue) {
        const parsed = new URL(rawContinue, window.location.origin);
        if (parsed.origin === window.location.origin) {
          return parsed.pathname + parsed.search + parsed.hash;
        }
      }
    } catch {}
    return "/";
  })();

  useEffect(() => {
    let active = true;
    const { auth } = getFirebaseServices();
    if (!auth || !oobCode || !["resetPassword", "verifyEmail"].includes(mode)) {
      setStatus("error");
      setMessage("Ce lien de confirmation est incomplet ou invalide. Demande un nouveau lien depuis la page de connexion.");
      return;
    }

    (async () => {
      try {
        if (mode === "resetPassword") {
          const email = await verifyPasswordResetCode(auth, oobCode);
          if (!active) return;
          setAccountEmail(email);
          setStatus("ready");
        } else if (mode === "verifyEmail") {
          await applyActionCode(auth, oobCode);
          if (!active) return;
          setStatus("success");
          setMessage("✅ Ton adresse e-mail a été confirmée avec succès ! Tu peux maintenant retourner sur ton parcours.");
        }
      } catch (err) {
        if (!active) return;
        const code = String(err?.code || err?.message || "").toLowerCase();
        setStatus("error");
        if (code.includes("operation-not-allowed") || code.includes("password_login_disabled")) {
          setMessage(
            "La connexion par E-mail / Mot de passe doit d'abord être activée dans Firebase Console (Authentication → Sign-in method → Adresse e-mail / Mot de passe)."
          );
        } else if (code.includes("expired-action-code")) {
          setMessage("Ce lien a expiré. Clique sur « Mot de passe oublié ? » pour recevoir un nouveau lien de confirmation.");
        } else {
          setMessage("Ce lien a déjà été utilisé ou a été remplacé par une demande plus récente. Ouvre le dernier courriel reçu ou redemande un lien.");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [mode, oobCode]);

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    if (!newPassword || newPassword.length < 6) {
      setMessage("Le nouveau mot de passe doit comporter au moins 6 caractères.");
      return;
    }
    if (newPassword !== confirmPwd) {
      setMessage("Les deux mots de passe ne correspondent pas.");
      return;
    }
    const { auth } = getFirebaseServices();
    if (!auth) return;
    setBusy(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus("success");
      setMessage("✅ Ton mot de passe a été modifié avec succès ! Tu peux maintenant te connecter avec ton nouveau mot de passe.");
    } catch (err) {
      const code = String(err?.code || err?.message || "").toLowerCase();
      if (code.includes("operation-not-allowed") || code.includes("password_login_disabled")) {
        setMessage("La connexion par E-mail / Mot de passe n'est pas encore activée dans Firebase Console.");
      } else if (code.includes("weak-password")) {
        setMessage("Choisis un mot de passe d'au moins 6 caractères.");
      } else {
        setMessage("Ce lien a expiré ou a déjà été utilisé. Redemande un nouveau lien.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-login-wrapper">
      <div className="card admin-login-card" style={{ maxWidth: 460 }}>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <span className="pill">✦ LE GRAND PÈLERINAGE DE LA BIBLE</span>
          <h1 style={{ margin: "10px 0 6px", fontSize: 23 }}>
            {mode === "verifyEmail" ? "Confirmation d'adresse e-mail" : "Nouveau mot de passe"}
          </h1>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Église Évangélique Assemblée de la Grâce · Issia (Côte d'Ivoire)
          </p>
        </div>

        {status === "loading" && (
          <p style={{ textAlign: "center", padding: "18px 0" }}>Vérification sécurisée du lien en cours…</p>
        )}

        {status === "ready" && mode === "resetPassword" && (
          <form onSubmit={handleResetSubmit} style={{ display: "grid", gap: 12 }}>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Compte confirmé : <strong>{accountEmail}</strong>
            </p>
            <label style={{ display: "grid", gap: 5, fontSize: 13, fontWeight: 700 }}>
              <span>Nouveau mot de passe (min. 6 caractères)</span>
              <input
                type={showPwd ? "text" : "password"}
                className="v2-text-input"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Au moins 6 caractères"
                required
              />
            </label>
            <label style={{ display: "grid", gap: 5, fontSize: 13, fontWeight: 700 }}>
              <span>Confirmer le nouveau mot de passe</span>
              <input
                type={showPwd ? "text" : "password"}
                className="v2-text-input"
                autoComplete="new-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Répète le mot de passe"
                required
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, cursor: "pointer" }}>
              <input type="checkbox" checked={showPwd} onChange={(e) => setShowPwd(e.target.checked)} />
              <span>Afficher le mot de passe</span>
            </label>
            {message && <div className="callout danger" style={{ fontSize: 13 }}>⚠️ {message}</div>}
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Enregistrement…" : "🔐 Enregistrer mon nouveau mot de passe"}
            </button>
          </form>
        )}

        {status === "success" && (
          <div style={{ display: "grid", gap: 14 }}>
            <div className="callout" style={{ fontSize: 13.5, borderColor: "#15803d", background: "#f0fdf4", color: "#14532d" }}>
              {message}
            </div>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                if (typeof window !== "undefined") window.location.href = safeReturnPath;
                else onDone?.();
              }}
            >
              Continuer vers l'application →
            </button>
          </div>
        )}

        {status === "error" && (
          <div style={{ display: "grid", gap: 14 }}>
            <div className="callout danger" style={{ fontSize: 13.5 }}>
              ⚠️ {message}
            </div>
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                if (typeof window !== "undefined") window.location.href = safeReturnPath;
                else onDone?.();
              }}
            >
              ← Retour à l'application
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

