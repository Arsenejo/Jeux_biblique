import React, { useRef } from "react";
import {
  Play,
  LogIn,
  Download,
  Sun,
  Moon,
  Sparkles,
  MapPin,
  Cloud
} from "lucide-react";
import {
  DEFAULT_APP_IDENTITY,
  DEFAULT_VITRINE_CONFIG,
  sanitizeAppIdentity,
  buildGoogleMapsDirectionsUrl
} from "../services/appIdentity";
import { usePointerParallax } from "../hooks/useMotionWeb";

/**
 * Écran d'ouverture immersif façon jeu mobile (Splash / Title Screen)
 * 100 % plein écran, zéro scroll, lumineux & chaleureux (aube dorée, vert & bleu ciel).
 */
export default function WelcomeLanding({
  appIdentity = DEFAULT_APP_IDENTITY,
  isAuthenticated = false,
  onLoginClick,
  onStartAsGuest,
  nightMode,
  setNightMode,
  pwaInstallPrompt,
  onInstallPwa
}) {
  const splashRef = useRef(null);
  usePointerParallax(splashRef, true);
  const brand = sanitizeAppIdentity(appIdentity || DEFAULT_APP_IDENTITY);
  const vitrine = brand.vitrine || DEFAULT_VITRINE_CONFIG;
  const splashCustomBlocks = (vitrine.customBlocks || []).filter((b) => b.target === "splash");
  const mapDirectionsUrl = buildGoogleMapsDirectionsUrl(brand);
  const logoSrc = brand.logoUrl || "/logo-pelerinage.svg";
  const handlePlay = () => {
    if (typeof onStartAsGuest === "function") {
      onStartAsGuest();
    } else if (typeof onLoginClick === "function") {
      onLoginClick();
    }
  };

  return (
    <div ref={splashRef} className="welcome-landing-shell game-splash-shell">
      {/* DÉCOR AUBE DORÉE & COLLINES VERDOYANTES EN ARRIÈRE-PLAN */}
      <div className="game-splash-backdrop" aria-hidden="true">
        <div className="splash-sun-glow" />
        <div className="splash-sun-orb" />
        <div className="splash-cloud splash-cloud-1" />
        <div className="splash-cloud splash-cloud-2" />
        <div className="splash-sparkle sp-1">✦</div>
        <div className="splash-sparkle sp-2">✧</div>
        <div className="splash-sparkle sp-3">✦</div>
        <svg
          className="splash-hills-svg"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="splash-hill-far"
            d="M0,192 C240,108 460,126 720,174 C980,222 1200,118 1440,164 L1440,320 L0,320 Z"
          />
          <path
            className="splash-hill-mid"
            d="M0,234 C280,162 560,248 860,200 C1120,158 1300,206 1440,224 L1440,320 L0,320 Z"
          />
          <path
            className="splash-hill-front"
            d="M0,272 C320,230 620,296 960,256 C1200,228 1350,258 1440,268 L1440,320 L0,320 Z"
          />
        </svg>
      </div>

      {/* BARRE DISCRÈTE HAUTE (ACTIONS RAPIDES) */}
      <header className="game-splash-topbar">
        <div className="splash-top-pill">
          <Sparkles size={13} aria-hidden="true" />
          <span>{vitrine.splashTopBadge || "Aventure Biblique Interactive"}</span>
        </div>

        <div className="splash-top-controls">
          {pwaInstallPrompt && (
            <button
              type="button"
              className="splash-icon-pill"
              onClick={onInstallPwa}
              title="Installer l'application sur ton appareil"
            >
              <Download size={15} aria-hidden="true" />
              <span className="hide-mobile">Installer</span>
            </button>
          )}

          <button
            type="button"
            className="splash-icon-btn"
            onClick={() => setNightMode((n) => !n)}
            title={nightMode ? "Mode Jour Lumineux" : "Mode Nuit Paisible"}
            aria-label={nightMode ? "Passer en mode jour lumineux" : "Passer en mode nuit paisible"}
            aria-pressed={Boolean(nightMode)}
          >
            {nightMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* SCÈNE CENTRALE DU JEU : GRAND LOGO + TITRE + BOUTON JOUER */}
      <main className="game-splash-center">
        <div className="splash-logo-stage">
          <div className="splash-logo-halo" aria-hidden="true" />
          <div className="splash-logo-frame">
            <img
              src={logoSrc}
              alt={`Logo ${brand.appName || "Le Grand Pèlerinage"}`}
              className="splash-logo-img"
              width={216}
              height={216}
            />
          </div>
        </div>

        <div className="splash-title-block">
          <h1 className="splash-game-title">
            {brand.appName || "Le Grand Pèlerinage"}
          </h1>
          <p className="splash-game-subtitle">
            {vitrine.splashSubtitle || `${brand.appSubtitle || "de la Bible"} · 272 étapes & 17 jeux`}
          </p>
          {vitrine.showSplashVerse !== false && (
            <p className="splash-verse-whisper">
              « {brand.mottoVerse || "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier."} » — {brand.mottoRef || "Psaume 119:105"}
            </p>
          )}
          {splashCustomBlocks.length > 0 && (
            <div className="splash-custom-notice" role="note">
              {splashCustomBlocks.slice(0, 1).map((b) => (
                <span key={b.id}>
                  {b.badge ? <b>{b.badge} · </b> : null}
                  {b.titre ? <strong>{b.titre}</strong> : null}
                  {b.titre && b.texte ? " — " : ""}
                  {b.texte}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="splash-actions-stack">
          <button
            type="button"
            className="splash-play-btn"
            onClick={handlePlay}
          >
            <span className="splash-play-icon" aria-hidden="true">
              <Play size={22} fill="currentColor" />
            </span>
            <span>
              {isAuthenticated
                ? (vitrine.splashContinueLabel || "CONTINUER L'AVENTURE")
                : (vitrine.splashPlayLabel || "JOUER")}
            </span>
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              className="splash-login-btn"
              onClick={onLoginClick}
            >
              <LogIn size={16} aria-hidden="true" />
              <span>{vitrine.splashLoginLabel || "Se connecter / Créer un compte"}</span>
              <Cloud size={14} aria-hidden="true" style={{ opacity: 0.75 }} />
            </button>
          )}
        </div>
      </main>

      {/* SIGNATURE DISCRÈTE EN BAS D'ÉCRAN */}
      <footer className="game-splash-footer">
        <span className="splash-church-sign">
          ✝ <strong>{brand.churchName || "Église Évangélique Assemblée de la Grâce"}</strong> · {brand.cityCountry || "Issia (Côte d'Ivoire)"}
        </span>
        {mapDirectionsUrl && (
          <a
            href={mapDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="splash-map-mini"
          >
            <MapPin size={12} aria-hidden="true" />
            <span>Localisation</span>
          </a>
        )}
      </footer>
    </div>
  );
}
