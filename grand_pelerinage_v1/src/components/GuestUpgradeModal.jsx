import React from "react";
import { X, Lock, Sparkles, ShieldCheck, CheckCircle2, ArrowRight } from "lucide-react";
import { useAccessibleModal } from "../hooks/useAccessibleModal.js";

/**
 * Fenêtre d'incitation douce pour convertir un visiteur invité en Pèlerin connecté (compte gratuit).
 * Rassure le joueur que tous ses points, perles et étapes déjà gagnées sont conservés automatiquement.
 */
export default function GuestUpgradeModal({
  isOpen,
  gateInfo = null,
  xp = 0,
  pearls = 0,
  completedStagesCount = 0,
  onClose,
  onOpenAuth
}) {
  const modalRef = useAccessibleModal(Boolean(isOpen), onClose);
  if (!isOpen) return null;

  const badge = gateInfo?.badge || "Compte pèlerin gratuit";
  const title = gateInfo?.title || "Débloque tout Le Grand Pèlerinage";
  const message =
    gateInfo?.message ||
    "Crée ton compte gratuit en 1 clic (Google ou e-mail) pour accéder aux 272 étapes, aux 9 mini-jeux, à la Fraternité et sauvegarder ta progression sur tous tes appareils.";

  const hasEarnedProgress = completedStagesCount > 0 || xp > 0 || pearls > 0;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={modalRef}
        className="modal-card guest-upgrade-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Fermer la fenêtre d'invitation"
        >
          <X size={20} />
        </button>

        <div className="guest-upgrade-head">
          <div className="guest-upgrade-icon" aria-hidden="true">
            <Lock size={22} />
          </div>
          <span className="guest-upgrade-pill">
            <Sparkles size={13} />
            <span>{badge}</span>
          </span>
          <h2>{title}</h2>
          <p>{message}</p>
        </div>

        {hasEarnedProgress && (
          <div className="guest-upgrade-preserve">
            <ShieldCheck size={18} />
            <div>
              <b>Tes acquis découverte seront 100 % conservés !</b>
              <span>
                {completedStagesCount} étape(s) · {xp} XP · {pearls} perle(s) transférés automatiquement sur ton compte.
              </span>
            </div>
          </div>
        )}

        <ul className="guest-upgrade-perks">
          <li>
            <CheckCircle2 size={15} />
            <span>7 Époques bibliques et les 272 étapes illimitées</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Tous les 9 Mini-Jeux, l'Arène de la Foi et les 66 Livres</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Mur de Prières, Groupes d'Église EEAG et Classement officiel</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Carnet spirituel privé, Jardin Leitner et Cartes de Bénédiction HD</span>
          </li>
        </ul>

        <div className="guest-upgrade-actions">
          <button
            type="button"
            className="primary-button full"
            onClick={() => {
              onClose?.();
              onOpenAuth?.();
            }}
          >
            <span>Créer mon compte gratuit / Connexion Google</span>
            <ArrowRight size={16} />
          </button>
          <button
            type="button"
            className="secondary-button full"
            onClick={onClose}
          >
            Continuer en mode découverte
          </button>
        </div>

        <p className="guest-upgrade-foot">
          100 % gratuit · Sans publicité · Œuvre de l'Église Évangélique Assemblée de la Grâce (Issia).
        </p>
      </div>
    </div>
  );
}
