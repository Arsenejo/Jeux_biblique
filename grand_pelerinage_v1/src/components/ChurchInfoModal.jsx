import React from "react";
import { X, MapPin, Clock, Phone, Mail, Globe, ExternalLink, BookOpen } from "lucide-react";
import { useAccessibleModal } from "../hooks/useAccessibleModal";
import {
  DEFAULT_APP_IDENTITY,
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsDirectionsUrl
} from "../services/appIdentity";

/**
 * FICHE OFFICIELLE DE L'ÉGLISE & LOCALISATION (GOOGLE MAPS)
 * Affiche en direct les informations configurées par l'administrateur dans /admin → Paramètres.
 */
export default function ChurchInfoModal({ isOpen, onClose, identity = DEFAULT_APP_IDENTITY }) {
  const containerRef = useAccessibleModal(isOpen, onClose);
  if (!isOpen) return null;

  const info = { ...DEFAULT_APP_IDENTITY, ...(identity || {}) };
  const embedUrl = buildGoogleMapsEmbedUrl(info);
  const directionsUrl = buildGoogleMapsDirectionsUrl(info);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="church-info-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card church-info-modal" ref={containerRef}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <div className="church-modal-logo">
              {info.logoUrl ? (
                <img src={info.logoUrl} alt={info.churchName} className="church-modal-logo-img" />
              ) : (
                <span>✝</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <small style={{ display: "block", fontSize: 11.5, opacity: 0.78 }}>
                {info.churchOwnerLabel}
              </small>
              <h3 id="church-info-title" style={{ margin: 0, fontSize: 18 }}>
                {info.churchName}
              </h3>
              <span style={{ fontSize: 12.5, opacity: 0.85 }}>📍 {info.cityCountry}</span>
            </div>
          </div>
          <button
            type="button"
            className="icon-close"
            onClick={onClose}
            aria-label="Fermer la fiche de l'église"
          >
            <X size={18} />
          </button>
        </div>

        <div className="church-info-body">
          {info.aboutDescription && (
            <p className="church-info-about">{info.aboutDescription}</p>
          )}

          {/* Carte interactive Google Maps */}
          {embedUrl && (
            <div className="church-map-iframe-wrap">
              <iframe
                title={`Localisation de ${info.churchName}`}
                src={embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}

          <div className="church-info-grid">
            {(info.address || info.cityCountry) && (
              <div className="church-info-item">
                <MapPin size={16} />
                <div>
                  <strong>Localisation</strong>
                  <p>{info.address || info.cityCountry}</p>
                </div>
              </div>
            )}

            {info.serviceTimes && (
              <div className="church-info-item">
                <Clock size={16} />
                <div>
                  <strong>Horaires des cultes & réunions</strong>
                  <p>{info.serviceTimes}</p>
                </div>
              </div>
            )}

            {info.phone && (
              <div className="church-info-item">
                <Phone size={16} />
                <div>
                  <strong>Téléphone / Secrétariat</strong>
                  <p>{info.phone}</p>
                </div>
              </div>
            )}

            {info.email && (
              <div className="church-info-item">
                <Mail size={16} />
                <div>
                  <strong>E-mail</strong>
                  <p>{info.email}</p>
                </div>
              </div>
            )}
          </div>

          {info.mottoVerse && (
            <div className="church-info-motto">
              <BookOpen size={15} />
              <div>
                <em>« {info.mottoVerse} »</em>
                {info.mottoRef && <span> — {info.mottoRef}</span>}
              </div>
            </div>
          )}

          <div className="church-info-actions">
            {directionsUrl && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="primary-button"
              >
                <MapPin size={16} />
                <span>Ouvrir l'itinéraire (Google Maps)</span>
                <ExternalLink size={14} />
              </a>
            )}
            {info.websiteUrl && (
              <a
                href={info.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="secondary-button"
              >
                <Globe size={16} />
                <span>Site / Page officielle</span>
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
