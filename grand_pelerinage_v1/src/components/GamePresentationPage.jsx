import React, { useRef } from "react";
import {
  ArrowLeft,
  Compass,
  Gamepad2,
  BookOpen,
  Users,
  Sparkles,
  Star,
  Gem,
  Trophy,
  Volume2,
  Smartphone,
  MapPin,
  Heart,
  Play
} from "lucide-react";
import {
  DEFAULT_APP_IDENTITY,
  DEFAULT_VITRINE_CONFIG,
  sanitizeAppIdentity,
  buildGoogleMapsDirectionsUrl
} from "../services/appIdentity.js";
import { usePointerParallax, useScrollReveal, useAnimatedCounter } from "../hooks/useMotionWeb.js";

/**
 * Page dédiée « Présentation du jeu » (distincte de l'écran d'ouverture).
 * Met en scène l'univers lumineux du Grand Pèlerinage avec les micro-interactions motion-web.
 */
export default function GamePresentationPage({
  appIdentity = DEFAULT_APP_IDENTITY,
  onBackToGame,
  onGoToParcours,
  onGoToGames,
  onOpenChurchInfo
}) {
  const pageRef = useRef(null);
  const heroRef = useRef(null);
  usePointerParallax(heroRef, true);
  useScrollReveal(pageRef);

  const countStages = useAnimatedCounter(272, 950);
  const countGames = useAnimatedCounter(17, 750);
  const countBooks = useAnimatedCounter(66, 850);
  const countChapters = useAnimatedCounter(1189, 1100);

  const brand = sanitizeAppIdentity(appIdentity || DEFAULT_APP_IDENTITY);
  const vitrine = brand.vitrine || DEFAULT_VITRINE_CONFIG;
  const pillars = Array.isArray(vitrine.pillars) ? vitrine.pillars : DEFAULT_VITRINE_CONFIG.pillars;
  const customBlocks = (vitrine.customBlocks || []).filter((b) => b.target !== "splash");
  const logoSrc = brand.logoUrl || "/logo-pelerinage.svg";
  const mapDirectionsUrl = buildGoogleMapsDirectionsUrl(brand);

  return (
    <section ref={pageRef} className="page presentation-page fade-in">
      {/* HERO LUMINEUX AUBE DORÉE AVEC PARALLAXE MOTION-WEB */}
      <div ref={heroRef} className="pres-hero-card">
        <div className="pres-hero-glow" aria-hidden="true" />
        <div className="pres-hero-top">
          <button type="button" className="pres-back-btn" onClick={onBackToGame}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Retour au jeu</span>
          </button>
          <span className="pres-pill">
            <Sparkles size={13} aria-hidden="true" />
            <span>{vitrine.presBadge || "Présentation officielle"}</span>
          </span>
        </div>

        <div className="pres-hero-body">
          <div className="pres-logo-medallion">
            <img src={logoSrc} alt={`Logo ${brand.appName}`} width={124} height={124} />
          </div>
          <div className="pres-hero-copy">
            <h1>{brand.appName || "Le Grand Pèlerinage"}</h1>
            <p className="pres-hero-tagline">
              {vitrine.presTagline || "Un voyage vivant, joyeux et interactif pour découvrir, méditer et enraciner la Parole de Dieu au quotidien — en solo, en famille ou à l'église."}
            </p>
            <blockquote className="pres-hero-verse">
              « {brand.mottoVerse || "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier."} »
              <span>— {brand.mottoRef || "Psaume 119:105"}</span>
            </blockquote>
            <div className="pres-hero-actions">
              <button type="button" className="splash-play-btn pres-cta-play" onClick={onGoToParcours || onBackToGame}>
                <Play size={18} fill="currentColor" aria-hidden="true" />
                <span>Explorer le Sentier</span>
              </button>
              <button type="button" className="secondary-button" onClick={onGoToGames || onBackToGame}>
                <Gamepad2 size={16} aria-hidden="true" />
                <span>Découvrir les 17 Jeux</span>
              </button>
            </div>
          </div>
        </div>

        {/* COMPTEURS ANIMÉS */}
        <div className="pres-counters-grid" aria-label="Chiffres clés du jeu">
          <div className="pres-counter-chip">
            <strong>{countStages}</strong>
            <span>Étapes bibliques</span>
          </div>
          <div className="pres-counter-chip">
            <strong>{countGames}</strong>
            <span>Jeux progressifs</span>
          </div>
          <div className="pres-counter-chip">
            <strong>{countBooks}</strong>
            <span>Livres de la Bible</span>
          </div>
          <div className="pres-counter-chip">
            <strong>{countChapters}</strong>
            <span>Chapitres intégraux</span>
          </div>
        </div>
      </div>

      {/* LES PILIERS DE L'EXPÉRIENCE (PILOTÉS PAR /ADMIN) */}
      {pillars.length > 0 && (
        <div className="pres-section" data-motion-reveal>
          <div className="pres-section-head">
            <span className="eyebrow">L'AVENTURE SPIRITUELLE</span>
            <h2>{vitrine.presSectionTitle || "Quatre espaces complémentaires pour grandir dans la foi"}</h2>
          </div>

          <div className="pres-pillars-grid">
            {pillars.map((pillar) => (
              <article key={pillar.id} className="pres-pillar-card" data-motion-reveal>
                <div className={`pres-pillar-icon ${pillar.couleur || "sky"}`}>
                  <span style={{ fontSize: 22 }} aria-hidden="true">{pillar.icone || "✨"}</span>
                </div>
                <h3>{pillar.titre}</h3>
                <p>{pillar.texte}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* BLOCS DE TEXTES PERSONNALISÉS AJOUTÉS PAR L'ADMIN */}
      {customBlocks.length > 0 && (
        <div className="pres-section" data-motion-reveal>
          <div className="pres-pillars-grid">
            {customBlocks.map((block) => (
              <article key={block.id} className="pres-pillar-card" data-motion-reveal>
                {block.badge && <span className="eyebrow">{block.badge}</span>}
                {block.titre && <h3 style={{ marginTop: 4 }}>{block.titre}</h3>}
                {block.texte && <p>{block.texte}</p>}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* SYSTÈME DE RÉCOMPENSES UNIFIÉ */}
      <div className="pres-section" data-motion-reveal>
        <div className="pres-section-head">
          <span className="eyebrow">PROGRESSION UNIFIÉE</span>
          <h2>{vitrine.presRewardsTitle || "Comment fonctionnent les récompenses ?"}</h2>
        </div>

        <div className="pres-rewards-grid">
          <div className="pres-reward-item">
            <span className="pres-reward-badge gold"><Star size={18} /></span>
            <div>
              <strong>Étoiles (⭐) — Déblocage des Jeux</strong>
              <p>Gagnées selon ta précision dans les mini-jeux (1 à 3 ⭐) et de manière surprise sur certaines étapes du Parcours.</p>
            </div>
          </div>
          <div className="pres-reward-item">
            <span className="pres-reward-badge sky"><Gem size={18} /></span>
            <div>
              <strong>Perles de vie (💎) — Aides Bibliques</strong>
              <p>Récompensent la précision sans erreur. Elles servent à activer le Conseil biblique (1 💎), l'indice 50/50 (2 💎), la Solution (4 💎) ou une Lampe (8 💎).</p>
            </div>
          </div>
          <div className="pres-reward-item">
            <span className="pres-reward-badge emerald"><Trophy size={18} /></span>
            <div>
              <strong>Points de joie (XP) &amp; Ligues Célestes</strong>
              <p>Partagés entre le Parcours et les Jeux : ils font évoluer ton rang et ta Ligue Céleste, synchronisés sur tous tes appareils.</p>
            </div>
          </div>
        </div>
      </div>

      {/* ACCESSIBILITÉ & PATERNITÉ SPIRITUELLE */}
      <div className="pres-church-banner" data-motion-reveal>
        <div className="pres-church-left">
          <span className="pres-church-cross" aria-hidden="true">✝</span>
          <div>
            <span className="eyebrow">PATERNITÉ SPIRITUELLE &amp; ACCESSIBILITÉ</span>
            <h3>{brand.churchName || "Église Évangélique Assemblée de la Grâce"}</h3>
            <p>
              Œuvre chrétienne gratuite et sans publicité sise à <b>{brand.cityCountry || "Issia (Côte d'Ivoire)"}</b>, pensée pour tous les âges — avec lecture vocale intégrale des questions et réponses (<Volume2 size={13} style={{ display: "inline", verticalAlign: "-2px" }} />) et installation directe sur mobile (<Smartphone size={13} style={{ display: "inline", verticalAlign: "-2px" }} />).
            </p>
          </div>
        </div>
        <div className="pres-church-actions">
          {mapDirectionsUrl && (
            <a
              href={mapDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="secondary-button"
            >
              <MapPin size={15} aria-hidden="true" />
              <span>Localisation</span>
            </a>
          )}
          {onOpenChurchInfo && (
            <button type="button" className="secondary-button" onClick={onOpenChurchInfo}>
              <Heart size={15} aria-hidden="true" />
              <span>Fiche Église</span>
            </button>
          )}
          <button type="button" className="primary-button" onClick={onBackToGame}>
            <Play size={15} aria-hidden="true" />
            <span>Reprendre le jeu</span>
          </button>
        </div>
      </div>
    </section>
  );
}

