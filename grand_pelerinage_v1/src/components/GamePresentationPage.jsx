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
import { DEFAULT_APP_IDENTITY, buildGoogleMapsDirectionsUrl } from "../services/appIdentity.js";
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

  const brand = { ...DEFAULT_APP_IDENTITY, ...(appIdentity || {}) };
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
            <span>Présentation officielle</span>
          </span>
        </div>

        <div className="pres-hero-body">
          <div className="pres-logo-medallion">
            <img src={logoSrc} alt={`Logo ${brand.appName}`} width={124} height={124} />
          </div>
          <div className="pres-hero-copy">
            <h1>{brand.appName || "Le Grand Pèlerinage"}</h1>
            <p className="pres-hero-tagline">
              Un voyage vivant, joyeux et interactif pour découvrir, méditer et enraciner la Parole de Dieu au quotidien — en solo, en famille ou à l'église.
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

      {/* LES 4 PILIERS DE L'EXPÉRIENCE */}
      <div className="pres-section" data-motion-reveal>
        <div className="pres-section-head">
          <span className="eyebrow">L'AVENTURE SPIRITUELLE</span>
          <h2>Quatre espaces complémentaires pour grandir dans la foi</h2>
        </div>

        <div className="pres-pillars-grid">
          <article className="pres-pillar-card" data-motion-reveal>
            <div className="pres-pillar-icon sky"><Compass size={22} /></div>
            <h3>Le Sentier des 7 Époques</h3>
            <p>
              De la Genèse à l'Apocalypse, progresse pas à pas à travers <b>272 étapes variées</b> (ordre des mots, QCM, texte à trous, vrai/faux, paires et « Qui a dit ? ») avec méditation biblique après chaque victoire.
            </p>
          </article>

          <article className="pres-pillar-card" data-motion-reveal>
            <div className="pres-pillar-icon emerald"><Gamepad2 size={22} /></div>
            <h3>17 Jeux à débloquer par Étoiles</h3>
            <p>
              Commence par le <b>Défi du Jour</b> puis débloque progressivement l'Épreuve des Béréens, le Bouclier de la Foi, l'Atlas du Pèlerin, les Paraboles, les Grilles et la Soirée d'Église en équipes. Ta position est sauvegardée automatiquement !
            </p>
          </article>

          <article className="pres-pillar-card" data-motion-reveal>
            <div className="pres-pillar-icon gold"><BookOpen size={22} /></div>
            <h3>Bible Complète &amp; Voix Audio HD</h3>
            <p>
              Lis ou écoute les <b>66 livres et 1 189 chapitres</b> (Louis Segond 1910), règle la voix et la vitesse de lecture dans ton Profil, et garde tes prières dans un carnet strictement personnel.
            </p>
          </article>

          <article className="pres-pillar-card" data-motion-reveal>
            <div className="pres-pillar-icon rose"><Users size={22} /></div>
            <h3>Fraternité &amp; Mode Hors-Ligne</h3>
            <p>
              Installe l'application sur téléphone ou ordinateur (PWA), prie avec la communauté sur le Mur Fraternel, partage des cartes de bénédiction et joue même sans connexion.
            </p>
          </article>
        </div>
      </div>

      {/* SYSTÈME DE RÉCOMPENSES UNIFIÉ */}
      <div className="pres-section" data-motion-reveal>
        <div className="pres-section-head">
          <span className="eyebrow">PROGRESSION UNIFIÉE</span>
          <h2>Comment fonctionnent les récompenses ?</h2>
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
