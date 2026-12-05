import React from "react";
import {
  BookOpen, Compass, Flame, Heart, Sparkles, ShieldCheck,
  LogIn, UserPlus, Download, Smartphone, Cloud, Sun, Moon,
  ChevronRight, Leaf, Shield, CheckCircle2, MapPin
} from "lucide-react";
import { DEFAULT_APP_IDENTITY, buildGoogleMapsDirectionsUrl } from "../services/appIdentity";

/**
 * Page d'accueil de présentation spirituelle et d'embarquement (Landing Gate)
 * Permet au joueur de découvrir le concept et de se connecter/s'inscrire
 * afin de synchroniser ses données dès le départ sans jamais rien perdre.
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
  const brand = { ...DEFAULT_APP_IDENTITY, ...(appIdentity || {}) };
  const mapDirectionsUrl = buildGoogleMapsDirectionsUrl(brand);
  return (
    <div className="welcome-landing-shell">
      {/* BARRE SUPÉRIEURE DE LA LANDING */}
      <header className="landing-topbar">
        <div className="brand">
          <div className="brand-mark">
            {brand.logoUrl ? (
              <img src={brand.logoUrl} alt="" className="brand-logo-img" />
            ) : (
              <>
                <BookOpen size={22} aria-hidden="true" />
                <span aria-hidden="true">✦</span>
              </>
            )}
          </div>
          <div>
            <strong>{brand.appName || "Le Grand Pèlerinage"}</strong>
            <small>{brand.appSubtitle || "de la Bible"} · Louis Segond 1910</small>
          </div>
        </div>

        <div className="landing-top-actions">
          <button
            type="button"
            className="landing-top-login-btn"
            onClick={isAuthenticated ? (onStartAsGuest || onLoginClick) : onLoginClick}
          >
            <LogIn size={15} aria-hidden="true" />
            <span>{isAuthenticated ? "Mon espace" : "Se connecter"}</span>
          </button>

          {pwaInstallPrompt && (
            <button
              type="button"
              className="pwa-install-pill-btn"
              onClick={onInstallPwa}
              title="Installer l'application sur ton appareil"
            >
              <Download size={15} aria-hidden="true" />
              <span className="hide-mobile">Installer l'App</span>
            </button>
          )}

          <button
            type="button"
            className="icon-button"
            onClick={() => setNightMode((n) => !n)}
            title={nightMode ? "Mode Jour" : "Mode Nuit Paisible"}
            aria-label={nightMode ? "Passer en mode jour" : "Passer en mode nuit paisible"}
            aria-pressed={Boolean(nightMode)}
          >
            {nightMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* SECTION HÉROS PRINCIPALE */}
      <main className="landing-content">
        <div className="landing-hero">
          <div className="landing-badge">
            <Sparkles size={14} />
            <span>UN VOYAGE INTERACTIF AU CŒUR DE LA PAROLE</span>
          </div>

          <h1 className="landing-title">
            Cheminez à travers les Écritures, <br />
            <span className="gradient-text">ancrez la Parole dans votre cœur.</span>
          </h1>

          <div className="landing-verse-quote">
            « {brand.mottoVerse || "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier."} »
            <cite>— {brand.mottoRef || "Psaume 119:105"} (Louis Segond 1910)</cite>
          </div>

          <p className="landing-description">
            Plus qu'un jeu biblique, <b>{brand.appName || "Le Grand Pèlerinage"}</b> est un compagnon vivant
            pour sonder les Écritures : <b>272 étapes</b> de la Genèse à l'Apocalypse, <b>17 mini-jeux de discernement</b> (Épreuve des Béréens, Bouclier de la Foi, Prophéties, Paraboles, Atlas, Grilles &amp; Soirée d'Église), la mémorisation espacée et une fraternité bienveillante.
          </p>

          {/* CHIFFRES CLÉS V2.1 */}
          <div className="landing-stats-strip" aria-label="Aperçu du contenu">
            <div className="landing-stat-pill"><strong>272</strong><span>Étapes bibliques</span></div>
            <div className="landing-stat-pill"><strong>17</strong><span>Mini-jeux &amp; Pack Vérité</span></div>
            <div className="landing-stat-pill"><strong>66</strong><span>Livres LSG 1910</span></div>
            <div className="landing-stat-pill"><strong>100 %</strong><span>Gratuit · Sans pub</span></div>
          </div>

          {/* APPELS À L'ACTION PROÉMINENTS */}
          <div className="landing-cta-box">
            <div className="cta-primary-wrapper">
              <button
                type="button"
                className="landing-btn-primary"
                onClick={isAuthenticated ? (onStartAsGuest || onLoginClick) : onLoginClick}
              >
                <LogIn size={20} aria-hidden="true" />
                <span>
                  {isAuthenticated
                    ? "Continuer vers mon Pèlerinage"
                    : "Créer mon compte gratuit / Me connecter"}
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <p className="cta-hint">
                <Cloud size={14} aria-hidden="true" />
                <b>Accès illimité &amp; multi-appareils</b> : Débloque les 7 époques, les 17 mini-jeux, le Défi 66 Livres, la Fraternité et reçois tes identifiants par e-mail.
              </p>
            </div>

            {!isAuthenticated && (
              <>
                <div className="cta-divider">
                  <span>ou</span>
                </div>

                <div className="cta-secondary-wrapper">
                  <button
                    type="button"
                    className="landing-btn-secondary"
                    onClick={onStartAsGuest}
                  >
                    <Leaf size={18} aria-hidden="true" />
                    <span>Essayer en Mode Découverte</span>
                  </button>
                  <p className="cta-hint muted">
                    Découvre gratuitement les 3 premières étapes, 2 mini-jeux par jour et la lecture libre de la Bible avant de créer ton compte.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* NOUVEAUTÉ : PACK VÉRITÉ & DISCERNEMENT */}
        <section className="landing-truth-showcase">
          <div className="section-title-center">
            <span className="eyebrow">NOUVEAUTÉ V2.1 · SONDER LES ÉCRITURES</span>
            <h2>Le Pack Vérité : 8 nouveaux jeux pour ancrer la Parole</h2>
          </div>
          <div className="landing-truth-chips">
            <span>⚖️ L'Épreuve des Béréens</span>
            <span>🛡️ Le Bouclier de la Foi</span>
            <span>🔭 Prophétie &amp; Accomplissement</span>
            <span>💬 Paroles de Vérité</span>
            <span>🌾 L'Atelier des Paraboles</span>
            <span>🗺️ L'Atlas du Pèlerin</span>
            <span>🧩 Grilles des Écritures</span>
            <span>🔥 Soirée d'Église en Équipes</span>
          </div>
        </section>

        {/* LES 4 PILIERS DE L'EXPÉRIENCE */}
        <section className="landing-pillars-section">
          <div className="section-title-center">
            <span className="eyebrow">FONCTIONNALITÉS SPIRITUELLES</span>
            <h2>Ce qui vous attend sur le Sentier</h2>
          </div>

          <div className="landing-pillars-grid">
            <div className="pillar-card">
              <div className="pillar-icon-box orange">
                <Compass size={24} />
              </div>
              <h3>7 Époques &amp; 272 étapes</h3>
              <p>
                De la Création du monde jusqu'à la Nouvelle Jérusalem, progressez le long d'un sentier panoramique
                fidèle au texte intégral Louis Segond 1910.
              </p>
              <ul className="pillar-bullets">
                <li><CheckCircle2 size={14} /> Questions renouvelées et Défi Jean</li>
                <li><CheckCircle2 size={14} /> Conseils de recherche biblique</li>
              </ul>
            </div>

            <div className="pillar-card">
              <div className="pillar-icon-box gold">
                <Flame size={24} />
              </div>
              <h3>17 Mini-Jeux &amp; Mode Église</h3>
              <p>
                Vérifiez les versets comme les Béréens, répondez aux épreuves par « Il est écrit », explorez nos 3 cartes bibliques
                ou animez un grand quiz en équipes pour la jeunesse et la famille.
              </p>
              <ul className="pillar-bullets">
                <li><CheckCircle2 size={14} /> Arène Infinie &amp; Défi 66 Livres</li>
                <li><CheckCircle2 size={14} /> Mode contemplatif sans pression</li>
              </ul>
            </div>

            <div className="pillar-card">
              <div className="pillar-icon-box green">
                <Leaf size={24} />
              </div>
              <h3>Jardin de la Parole &amp; Audio</h3>
              <p>
                Enracinez les versets de vie dans votre cœur grâce à la révision espacée en 4 étapes,
                à l'écoute audio et à un carnet spirituel strictement privé.
              </p>
              <ul className="pillar-bullets">
                <li><CheckCircle2 size={14} /> Écoute audio de la Parole</li>
                <li><CheckCircle2 size={14} /> Carnet personnel 100 % confidentiel</li>
              </ul>
            </div>

            <div className="pillar-card">
              <div className="pillar-icon-box blue">
                <Smartphone size={24} />
              </div>
              <h3>Fraternité &amp; Multi-Appareils</h3>
              <p>
                Installez l'application sur smartphone, tablette ou ordinateur, priez ensemble sur le Mur fraternel,
                partagez des cartes de bénédiction et jouez même hors connexion.
              </p>
              <ul className="pillar-bullets">
                <li><CheckCircle2 size={14} /> Fonctionne hors ligne avec reprise auto</li>
                <li><CheckCircle2 size={14} /> Cartes de bénédiction &amp; groupes d'église</li>
              </ul>
            </div>
          </div>
        </section>

        {/* BANDEAU DE BIENVENUE FRATERNELLE */}
        <section className="landing-footer-note">
          <Heart size={24} className="heart-pulse" />
          <div>
            <b>Une marche paisible et sans jugement</b>
            <p>
              Aucun prérequis n'est nécessaire : débutant curieux ou lecteur passionné des Écritures,
              avancez à votre propre rythme dans la joie et la paix.
            </p>
          </div>
          <button
            type="button"
            className="landing-btn-inline"
            onClick={isAuthenticated ? (onStartAsGuest || onLoginClick) : onLoginClick}
          >
            {isAuthenticated ? "Reprendre mon parcours →" : "Commencer maintenant →"}
          </button>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="church-ownership-badge-landing">
          <span className="church-cross-symbol">
            {brand.logoUrl ? <img src={brand.logoUrl} alt="" className="sidebar-church-logo-img" /> : "✝"}
          </span>
          <div className="church-info-landing">
            <strong>Propriété & Paternité Spirituelle</strong>
            <p>
              Ce jeu est la propriété exclusive de l'<b>{brand.churchName || "Église Évangélique Assemblée de la Grâce"}</b>, sise à <b>{brand.cityCountry || "Issia (Côte d'Ivoire)"}</b>.
            </p>
            <small>{brand.aboutDescription || "Œuvre chrétienne dédiée à l'édification de la foi et à l'enracinement dans la Parole de Dieu."}</small>
            {brand.serviceTimes && (
              <p style={{ margin: "6px 0 0", fontSize: 12.5, opacity: 0.9 }}>
                ⏰ {brand.serviceTimes}
              </p>
            )}
            {mapDirectionsUrl && (
              <div style={{ marginTop: 8 }}>
                <a
                  href={mapDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="landing-map-link"
                >
                  <MapPin size={13} aria-hidden="true" />
                  <span>Voir la localisation sur Google Maps</span>
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
              </div>
            )}
          </div>
        </div>

        <p className="landing-app-credits">✦ {brand.appName || "Le Grand Pèlerinage"} {brand.appSubtitle || "de la Bible"} · Application Web Progressive & Évangélique</p>
        <p className="license">Basé sur la Sainte Bible selon la version Louis Segond 1910 (domaine public).</p>
      </footer>
    </div>
  );
}
