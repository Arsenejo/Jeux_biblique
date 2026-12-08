import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { BIBLE_66_BOOKS } from "../../data/bible66Books.js";
import { getFirebaseServices, fetchClassementFraternel, sendPelerinPasswordReset } from "../../services/firebase.js";
import { checkMailServerHealth } from "../../services/brevoMailer.js";
import { checkVapidPushReadiness } from "../../services/notificationsEngine.js";
import { fetchCloudGroupsOverview } from "../../services/churchGroupCloud.js";
import {
  DEFAULT_APP_IDENTITY,
  DEFAULT_VITRINE_CONFIG,
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsDirectionsUrl,
  compressLogoFileToDataUrl
} from "../../services/appIdentity.js";
import {
  loadAdminSession,
  verifyAdminCredentials,
  verifyAdminGoogleSignIn,
  logoutAdminSession,
  resendAdminVerificationEmail,
  resolveFirebaseAdminRole,
  getAllowedAdminTabs,
  hydrateAdminConfigsFromCloud,
  fetchAdminTeamFromCloud,
  fetchAdminAuditLogsFromCloud,
  buildChurchAdminMetrics,
  getPedagogicalDifficultyInsights,
  loadLocalAnnouncements,
  fetchChurchAnnouncements,
  publishChurchAnnouncement,
  deleteChurchAnnouncement,
  loadWeeklySpiritualConfig,
  saveWeeklySpiritualConfig,
  loadChurchCampaigns,
  createChurchCampaign,
  deleteChurchCampaign,
  loadCustomBibleContents,
  addCustomBibleContent,
  deleteCustomBibleContent,
  approveCommunityPrayer,
  toggleCommunityPrayerVisibility,
  fetchAllPrayersForAdmin,
  deleteCommunityPrayerAdmin,
  loadAccountStatuses,
  setPlayerAccountBlocked,
  setPlayerLeaderboardHidden,
  loadDynamicBlacklist,
  saveDynamicBlacklist,
  fetchRegisteredPseudos,
  releaseReservedPseudo,
  fetchDefiJeanLeaderboard,
  removeLeaderboardEntry,
  deleteChurchGroupAdmin,
  broadcastGlobalNotification,
  loadAdminTeam,
  upsertAdminMember,
  removeAdminMember,
  loadAdminAuditLogs,
  loadSystemFlags,
  saveSystemFlags,
  loadAppIdentity,
  saveAppIdentity,
  loadGamesAdminConfig,
  saveGamesAdminConfig,
  loadBlessingsConfig,
  addAdminBlessingCard,
  deleteAdminBlessingCard,
  resetAdminBlessingCards,
  addAdminBlessingTheme,
  deleteAdminBlessingTheme,
  saveBlessingCardSettings,
  buildFullAdminBackupPayload,
  exportLeaderboardCsv
} from "../../services/adminAnalytics.js";

const ADMIN_TABS = [
  { id: "analytics", label: "📊 Analytique" },
  { id: "announcements", label: "📢 Annonces" },
  { id: "campaigns", label: "🎯 Pilotage & Concours" },
  { id: "games", label: "🎮 Studio des Jeux" },
  { id: "blessings", label: "🕊️ Cartes Bénédiction" },
  { id: "cms", label: "📖 CMS Biblique" },
  { id: "moderation", label: "🕊️ Modération" },
  { id: "users", label: "👥 Joueurs & Classements" },
  { id: "groups", label: "⛪ Groupes" },
  { id: "broadcast", label: "🔔 Notifications" },
  { id: "rbac", label: "🔐 Rôles & Audit" },
  { id: "system", label: "⚙️ Système & Backup" }
];

const ADMIN_GAMES_LIST = [
  { id: "daily", label: "☀️ Le Défi du Jour" },
  { id: "mystery", label: "✨ Le Verset Mystère" },
  { id: "berean", label: "⚖️ L'Épreuve des Béréens" },
  { id: "prophecy", label: "🔭 Prophétie & Accomplissement" },
  { id: "whosaid", label: "💬 Paroles de Vérité (Qui a dit ?)" },
  { id: "shield", label: "🛡️ Le Bouclier de la Foi" },
  { id: "parables", label: "🌾 L'Atelier des Paraboles" },
  { id: "atlas", label: "🗺️ L'Atlas du Pèlerin" },
  { id: "wordgrid", label: "🧩 Grilles des Écritures" },
  { id: "churchquiz", label: "🔥 Soirée d'Église (Équipes)" },
  { id: "whoami", label: "🕵️ Qui suis-je dans la Bible ?" },
  { id: "chrono", label: "⏳ Chronologie Biblique" },
  { id: "pairs", label: "🔗 Les Paires de la Parole" },
  { id: "treasure", label: "🗝️ L'Énigme du Trésor" },
  { id: "listen", label: "🔊 Écoute et Reconnais" },
  { id: "duel", label: "🤝 Duel Biblique Asynchrone" },
  { id: "characters", label: "🧭 Parcours des Personnages" },
  { id: "arena", label: "⚔️ Arène QCM Infinie" },
  { id: "books66", label: "📚 Défi 66 Livres" }
];

function triggerFileDownload(filename, content, mimeType) {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminPortalApp({
  leaderboard = [],
  prayers = [],
  memorizationStats = {},
  completedStages = [],
  gameStats = {},
  epochStages = {},
  onBackToPublic
}) {
  const [session, setSession] = useState(() => loadAdminSession());
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotNotice, setForgotNotice] = useState("");
  const lastAdminResetRef = useRef(0);
  const [mailHealth, setMailHealth] = useState(null);
  const [mailHealthBusy, setMailHealthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState("analytics");
  const [statusToast, setStatusToast] = useState("");

  // États des 10 piliers
  const [announcements, setAnnouncements] = useState(() => loadLocalAnnouncements());
  const [annTitle, setAnnTitle] = useState("");
  const [annText, setAnnText] = useState("");
  const [annPinned, setAnnPinned] = useState(false);

  const [weeklyCfg, setWeeklyCfg] = useState(() => loadWeeklySpiritualConfig());
  const [campaigns, setCampaigns] = useState(() => loadChurchCampaigns());
  const [campTitle, setCampTitle] = useState("");
  const [campDesc, setCampDesc] = useState("");
  const [campBook, setCampBook] = useState("Jean");

  const [cmsItems, setCmsItems] = useState(() => loadCustomBibleContents());
  const [cmsType, setCmsType] = useState("verset");
  const [cmsBook, setCmsBook] = useState("Jean");
  const [cmsRef, setCmsRef] = useState("");
  const [cmsText, setCmsText] = useState("");
  const [cmsQuestion, setCmsQuestion] = useState("");
  const [cmsOpt0, setCmsOpt0] = useState("");
  const [cmsOpt1, setCmsOpt1] = useState("");
  const [cmsOpt2, setCmsOpt2] = useState("");
  const [cmsOpt3, setCmsOpt3] = useState("");
  const [cmsExpl, setCmsExpl] = useState("");

  const [localPrayers, setLocalPrayers] = useState(prayers);
  const [blacklistInput, setBlacklistInput] = useState(() => loadDynamicBlacklist().join(", "));

  const [localLeaderboard, setLocalLeaderboard] = useState(leaderboard);
  const [accountStatuses, setAccountStatuses] = useState(() => loadAccountStatuses());
  const [blockReasonInput, setBlockReasonInput] = useState("Non-respect de la charte fraternelle — contactez le secrétariat de l'église.");
  const [defiJeanBoard, setDefiJeanBoard] = useState([]);
  const [registeredPseudos, setRegisteredPseudos] = useState([]);
  const [cloudGroups, setCloudGroups] = useState([]);

  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");

  const [adminTeam, setAdminTeam] = useState(() => loadAdminTeam());
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminUid, setNewAdminUid] = useState("");
  const [newAdminRole, setNewAdminRole] = useState("enseignant");
  const [auditLogs, setAuditLogs] = useState(() => loadAdminAuditLogs());

  const [systemFlags, setSystemFlags] = useState(() => loadSystemFlags());
  const [appIdentity, setAppIdentity] = useState(() => loadAppIdentity());
  const [newPillarIcon, setNewPillarIcon] = useState("✨");
  const [newPillarTitle, setNewPillarTitle] = useState("");
  const [newPillarText, setNewPillarText] = useState("");
  const [newPillarColor, setNewPillarColor] = useState("sky");
  const [newBlockBadge, setNewBlockBadge] = useState("");
  const [newBlockTitle, setNewBlockTitle] = useState("");
  const [newBlockText, setNewBlockText] = useState("");
  const [newBlockTarget, setNewBlockTarget] = useState("presentation");
  const [logoUploadBusy, setLogoUploadBusy] = useState(false);
  const [cloudRefreshing, setCloudRefreshing] = useState(false);
  const logoInputRef = useRef(null);

  const [gamesConfig, setGamesConfig] = useState(() => loadGamesAdminConfig());
  const [gameContentType, setGameContentType] = useState("whoami");
  const [gameBook, setGameBook] = useState("Genèse");
  const [gameRef, setGameRef] = useState("");
  const [gameTitle, setGameTitle] = useState("");
  const [gameAnswer, setGameAnswer] = useState("");
  const [gameAudioText, setGameAudioText] = useState("");
  const [gameCluesText, setGameCluesText] = useState("");
  const [gameOptionsText, setGameOptionsText] = useState("");
  const [gameLinesText, setGameLinesText] = useState("");
  const [gameExpl, setGameExpl] = useState("");

  const [blessingsConfig, setBlessingsConfig] = useState(() => loadBlessingsConfig());
  const [blCardRef, setBlCardRef] = useState("");
  const [blCardTheme, setBlCardTheme] = useState("");
  const [blCardText, setBlCardText] = useState("");
  const [blCardMsg, setBlCardMsg] = useState("");
  const [blThemeNom, setBlThemeNom] = useState("");
  const [blThemeBg1, setBlThemeBg1] = useState("#0f172a");
  const [blThemeBg2, setBlThemeBg2] = useState("#1e1b4b");
  const [blThemeGold, setBlThemeGold] = useState("#f59e0b");
  const [blThemeAccent, setBlThemeAccent] = useState("#fbbf24");

  const toastTimerRef = useRef(null);

  useEffect(() => {
    setLocalPrayers(prayers);
  }, [prayers]);

  useEffect(() => {
    setLocalLeaderboard(leaderboard);
  }, [leaderboard]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Vérification continue contre Firebase Auth réel (neutralise toute falsification sessionStorage/localStorage)
  useEffect(() => {
    const { auth } = getFirebaseServices();
    if (!auth) return undefined;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setSession(null);
        try {
          if (typeof sessionStorage !== "undefined") sessionStorage.removeItem("pelerinage_admin_session_v2");
          if (typeof localStorage !== "undefined") localStorage.removeItem("pelerinage_admin_session_v2");
        } catch {}
        return;
      }
      const role = await resolveFirebaseAdminRole(fbUser);
      if (!role) {
        setSession(null);
        return;
      }
      setSession((prev) => ({
        ...(prev || {}),
        email: String(fbUser.email || prev?.email || "").toLowerCase(),
        role,
        uid: fbUser.uid,
        emailVerified: Boolean(fbUser.emailVerified),
        cloudConnected: true,
        expiresAt: prev?.expiresAt || Date.now() + 12 * 60 * 60 * 1000
      }));
    });
    return () => unsub();
  }, []);

  const showMsg = useCallback((msg) => {
    setStatusToast(msg);
    setAuditLogs(loadAdminAuditLogs());
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStatusToast(""), 3500);
  }, []);

  const handleCreateGameContent = async () => {
    const parsedOptions = gameOptionsText.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    const parsedClues = gameCluesText.split("\n").map((s) => s.trim()).filter(Boolean);
    const nowTag = Date.now();
    const lines = gameLinesText.split("\n").map((l) => l.trim()).filter(Boolean);

    const payload = {
      type: gameContentType,
      livre: gameBook,
      ref: gameRef,
      texte: gameContentType === "verset" ? gameAudioText : "",
      question: gameContentType === "listen" || gameContentType === "qcm" ? gameTitle : "",
      options: parsedOptions,
      correctIndex: 0,
      reponse: gameAnswer,
      indices: parsedClues,
      audioText: gameContentType === "listen" ? gameAudioText : "",
      titre: gameContentType === "chrono" || gameContentType === "pairs" ? gameTitle : "",
      events: gameContentType === "chrono"
        ? lines.map((line, idx) => {
          const [label, eRef] = line.split("|").map((p) => p.trim());
          return { id: `ce-${nowTag}-${idx}`, label, ref: eRef || gameRef };
        })
        : [],
      pairs: gameContentType === "pairs"
        ? lines.map((line, idx) => {
          const [left, right] = line.split("|").map((p) => p.trim());
          return { id: `cp-${nowTag}-${idx}`, left: left || "", right: right || "" };
        }).filter((p) => p.left && p.right)
        : [],
      explication: gameExpl
    };

    const res = await addCustomBibleContent(payload);
    if (!res.ok) {
      showMsg("⚠️ " + res.error);
      return;
    }
    setCmsItems(res.contents);
    setGameRef("");
    setGameTitle("");
    setGameAnswer("");
    setGameAudioText("");
    setGameCluesText("");
    setGameOptionsText("");
    setGameLinesText("");
    setGameExpl("");
    showMsg("✅ Niveau / contenu ajouté au Studio des Jeux !");
  };

  const refreshCloudCollections = useCallback(async () => {
    setCloudRefreshing(true);
    try {
      const [hydrated, pseudos, jeanLb, grps, team, logs, allPrayers, fullBoard] = await Promise.all([
        hydrateAdminConfigsFromCloud(),
        fetchRegisteredPseudos(),
        fetchDefiJeanLeaderboard(),
        fetchCloudGroupsOverview(),
        fetchAdminTeamFromCloud(),
        fetchAdminAuditLogsFromCloud(),
        fetchAllPrayersForAdmin(),
        fetchClassementFraternel({ includeHidden: true })
      ]);
      if (hydrated) {
        setAnnouncements(hydrated.announcements || []);
        setWeeklyCfg(hydrated.weeklySpiritualConfig);
        setCampaigns(hydrated.campaigns || []);
        setCmsItems(hydrated.customBibleContents || []);
        setBlacklistInput((hydrated.blacklist || []).join(", "));
        setSystemFlags(hydrated.systemFlags);
        if (hydrated.appIdentity) setAppIdentity(hydrated.appIdentity);
        if (hydrated.accountStatuses) setAccountStatuses(hydrated.accountStatuses);
        setGamesConfig(hydrated.gamesConfig);
        setBlessingsConfig(hydrated.blessingsConfig);
      }
      if (Array.isArray(allPrayers)) setLocalPrayers(allPrayers);
      if (Array.isArray(fullBoard)) setLocalLeaderboard(fullBoard);
      if (Array.isArray(pseudos)) setRegisteredPseudos(pseudos);
      if (Array.isArray(jeanLb)) setDefiJeanBoard(jeanLb);
      if (Array.isArray(grps)) setCloudGroups(grps);
      if (Array.isArray(team)) setAdminTeam(team);
      if (Array.isArray(logs)) setAuditLogs(logs);
    } finally {
      setCloudRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      refreshCloudCollections();
    }
  }, [session, refreshCloudCollections]);

  const allowedTabs = useMemo(
    () => (session ? getAllowedAdminTabs(session.role) : []),
    [session]
  );

  useEffect(() => {
    if (session && allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [session, allowedTabs, activeTab]);

  const metrics = useMemo(
    () =>
      buildChurchAdminMetrics({
        leaderboard: localLeaderboard,
        defiJeanLeaderboard: defiJeanBoard,
        groups: cloudGroups,
        prayers: localPrayers,
        memorizationStats,
        completedStages,
        gameStats
      }),
    [localLeaderboard, defiJeanBoard, cloudGroups, localPrayers, memorizationStats, completedStages, gameStats]
  );

  const difficulty = useMemo(
    () => getPedagogicalDifficultyInsights(completedStages, epochStages),
    [completedStages, epochStages]
  );

  const vapidReady = useMemo(() => checkVapidPushReadiness(), []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setLoggingIn(true);
    try {
      const res = await verifyAdminCredentials(emailInput, passwordInput);
      if (!res.ok) {
        setAuthError(res.error);
        return;
      }
      setSession(res.session);
      setPasswordInput("");
      showMsg("✅ Session administrateur ouverte.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminForgotSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setForgotNotice("");
    const now = Date.now();
    if (now - lastAdminResetRef.current < 30000) {
      const waitSec = Math.ceil((30000 - (now - lastAdminResetRef.current)) / 1000);
      setAuthError(`Par mesure de sécurité, patiente ${waitSec}s avant de demander un nouvel e-mail de confirmation.`);
      return;
    }
    const clean = String(emailInput || "").trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      setAuthError("Saisis ton adresse e-mail administrateur pour recevoir le lien de confirmation.");
      return;
    }
    setForgotBusy(true);
    try {
      await sendPelerinPasswordReset(clean, { redirectPath: "/admin" });
      lastAdminResetRef.current = Date.now();
      setForgotNotice(
        `✉️ Si un compte administrateur est associé à ${clean}, un e-mail de confirmation vient d'être envoyé. Ouvre ta boîte de réception (et vérifie aussi tes spams / courriers indésirables), puis clique sur le lien sécurisé pour modifier ton mot de passe.`
      );
    } catch (err) {
      setAuthError(err?.message || "Impossible d'envoyer l'e-mail de confirmation pour le moment.");
    } finally {
      setForgotBusy(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAuthError("");
    setForgotNotice("");
    setLoggingIn(true);
    try {
      const res = await verifyAdminGoogleSignIn();
      if (res?.redirected) return;
      if (!res?.ok) {
        setAuthError(res?.error || "Connexion Google administrateur refusée.");
        return;
      }
      setSession(res.session);
      showMsg("✅ Session administrateur ouverte via Google.");
    } finally {
      setLoggingIn(false);
    }
  };

  if (!session) {
    return (
      <main className="admin-login-wrapper">
        <div className="card admin-login-card">
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <span className="pill">🛡️ ACCÈS RESTREINT · /admin</span>
            <h1 style={{ margin: "10px 0 6px", fontSize: 24 }}>
              {forgotMode ? "Récupération Administrateur" : "Portail d'Administration"}
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Église Évangélique Assemblée de la Grâce · Issia (Côte d'Ivoire)
            </p>
          </div>

          {forgotMode ? (
            <form onSubmit={handleAdminForgotSubmit} style={{ display: "grid", gap: 12 }}>
              <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
                Par sécurité, toute réinitialisation de mot de passe administrateur exige une <strong>confirmation par e-mail</strong>. Tu recevras un lien sécurisé en français.
              </p>
              <label style={{ display: "grid", gap: 5, fontSize: 13, fontWeight: 700 }}>
                <span>Adresse e-mail administrateur</span>
                <input
                  type="email"
                  className="v2-text-input"
                  autoComplete="username"
                  placeholder="ex. responsable@eglise.org"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  required
                />
              </label>

              {authError && (
                <div className="callout danger" style={{ fontSize: 13 }}>
                  ⚠️ {authError}
                </div>
              )}

              {forgotNotice && (
                <div className="callout auth-action-success-callout" role="status" style={{ fontSize: 13 }}>
                  {forgotNotice}
                </div>
              )}

              <button type="submit" className="btn primary" disabled={forgotBusy}>
                {forgotBusy ? "Envoi de la confirmation…" : "✉️ Envoyer le lien de confirmation par e-mail"}
              </button>

              <button
                type="button"
                className="btn secondary small"
                onClick={() => {
                  setForgotMode(false);
                  setAuthError("");
                  setForgotNotice("");
                }}
              >
                ← Retour à la connexion administrateur
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} style={{ display: "grid", gap: 12 }}>
              <button
                type="button"
                className="google-auth-button-refined"
                onClick={handleAdminGoogleLogin}
                disabled={loggingIn}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continuer avec Google (Admin)</span>
              </button>

              <div className="auth-separator" style={{ margin: "2px 0" }}>
                <div className="sep-line" />
                <span>ou par e-mail &amp; mot de passe</span>
                <div className="sep-line" />
              </div>

              <label style={{ display: "grid", gap: 5, fontSize: 13, fontWeight: 700 }}>
                <span>Adresse e-mail administrateur</span>
                <input
                  type="email"
                  className="v2-text-input"
                  autoComplete="username"
                  placeholder="ex. responsable@eglise.org"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  required
                />
              </label>

              <div style={{ display: "grid", gap: 5 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <label htmlFor="admin-password-input" style={{ fontSize: 13, fontWeight: 700 }}>
                    Mot de passe
                  </label>
                  <button
                    type="button"
                    className="auth-forgot-link"
                    onClick={() => {
                      setForgotMode(true);
                      setAuthError("");
                      setForgotNotice("");
                    }}
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    id="admin-password-input"
                    type={showPassword ? "text" : "password"}
                    className="v2-text-input"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    style={{ flex: 1 }}
                    required
                  />
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => setShowPassword((s) => !s)}
                  >
                    {showPassword ? "Masquer" : "Afficher"}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="callout danger" style={{ fontSize: 13 }}>
                  ⚠️ {authError}
                </div>
              )}

              <button type="submit" className="btn primary" disabled={loggingIn}>
                {loggingIn ? "Vérification en cours..." : "🔐 Ouvrir l'espace d'administration"}
              </button>
            </form>
          )}

          <div style={{ marginTop: 16, textAlign: "center" }}>
            <button
              type="button"
              className="btn secondary small"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.history.pushState({}, "", "/");
                }
                onBackToPublic?.();
              }}
            >
              ← Retour à l'application publique
            </button>
          </div>
        </div>
      </main>
    );
  }

  const visibleTabs = ADMIN_TABS.filter((t) => allowedTabs.includes(t.id));
  const canView = (tabId) => activeTab === tabId && allowedTabs.includes(tabId);

  return (
    <div className="admin-portal-shell">
      <header className="admin-topbar">
        <div>
          <h1 className="sr-only">Portail d'Administration · Le Grand Pèlerinage</h1>
          <span className="pill">🛡️ {session.role.toUpperCase()}</span>
          <strong style={{ marginLeft: 8 }}>{session.email}</strong>
          <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>
            {session.cloudConnected ? "☁️ Firebase Auth Vérifié" : "⚠️ Hors-ligne"}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn secondary small"
            disabled={cloudRefreshing}
            onClick={refreshCloudCollections}
          >
            {cloudRefreshing ? "⏳ Actualisation…" : "🔄 Actualiser"}
          </button>
          <button
            type="button"
            className="btn secondary small"
            onClick={() => {
              if (typeof window !== "undefined") window.history.pushState({}, "", "/");
              onBackToPublic?.();
            }}
          >
            🌐 Voir le site (/)
          </button>
          <button
            type="button"
            className="btn secondary small"
            onClick={async () => {
              await logoutAdminSession();
              setSession(null);
            }}
          >
            Déconnexion
          </button>
        </div>
      </header>

      <div className="admin-body-layout">
        <nav className="admin-sidebar" aria-label="Navigation Administration">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn small ${activeTab === t.id ? "primary" : "secondary"}`}
              style={{ justifyContent: "flex-start" }}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <main className="admin-main">
          {session.emailVerified === false && (
            <div className="callout" style={{ marginBottom: 14, borderColor: "#d97706", background: "rgba(245, 158, 11, 0.12)" }}>
              ⚠️ <strong>Vérification e-mail requise :</strong> votre compte Firebase n'est pas encore vérifié. Cliquez pour recevoir le lien de confirmation et activer les écritures Firestore sécurisées :
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn primary small"
                  onClick={async () => {
                    const res = await resendAdminVerificationEmail();
                    showMsg(res.ok ? "📧 E-mail de vérification envoyé ! Reconnectez-vous après validation." : `⚠️ ${res.error}`);
                  }}
                >
                  Renvoyer l'e-mail de vérification
                </button>
              </div>
            </div>
          )}

          <div className="callout" style={{ marginBottom: 14 }}>
            🔒 <strong>Confidentialité garantie :</strong> les carnets spirituels privés (`/pelerins/uid/carnet`) restent strictement privés et isolés par règle Firestore pour chaque fidèle et ne sont jamais accessibles ici.
          </div>

          {canView("analytics") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="v2-kpi-grid">
                <div className="card v2-kpi-box"><div className="v2-kpi-val">{metrics.activePilgrims}</div><div className="v2-kpi-label">Pèlerins classés</div></div>
                <div className="card v2-kpi-box"><div className="v2-kpi-val">{metrics.defiJeanPlayers}</div><div className="v2-kpi-label">Joueurs Défi Jean</div></div>
                <div className="card v2-kpi-box"><div className="v2-kpi-val">{metrics.totalCompletedStages}</div><div className="v2-kpi-label">Étapes validées</div></div>
                <div className="card v2-kpi-box"><div className="v2-kpi-val">{metrics.memorizedVerses}</div><div className="v2-kpi-label">Versets maîtrisés</div></div>
                <div className="card v2-kpi-box"><div className="v2-kpi-val">{metrics.prayersPublished}</div><div className="v2-kpi-label">Prières publiques</div></div>
                <div className="card v2-kpi-box"><div className="v2-kpi-val">{metrics.reportedPrayersCount}</div><div className="v2-kpi-label">Prières signalées</div></div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>📚 Difficulté & Progression par Époque</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {difficulty.map((d) => (
                    <div key={d.epochId} style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(148,163,184,0.1)" }}>
                      <strong>{d.epochId.toUpperCase()} ({d.done}/{d.total})</strong>
                      <span className="badge">{d.completionPct}% · {d.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {canView("announcements") && (
            <div style={{ display: "grid", gap: 14 }}>
              <form
                className="card"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await publishChurchAnnouncement({
                    titre: annTitle || "Annonce EEAG Issia",
                    texte: annText,
                    auteur: session.email,
                    epingle: annPinned
                  });
                  if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                  setAnnouncements(res.announcements);
                  setAnnTitle("");
                  setAnnText("");
                  setAnnPinned(false);
                  showMsg("📢 Annonce publiée !");
                }}
              >
                <h3 style={{ marginTop: 0 }}>📢 Nouvelle Annonce Officielle</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  <input className="v2-text-input" placeholder="Titre (ex. Veillée de prière vendredi 19h)" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
                  <textarea rows={3} className="v2-textarea" placeholder="Contenu de l'annonce..." value={annText} onChange={(e) => setAnnText(e.target.value)} />
                  <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} />
                    <span>Épingler en haut de l'Accueil</span>
                  </label>
                  <button type="submit" className="btn primary small">Publier l'annonce</button>
                </div>
              </form>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Annonces actives ({announcements.length})</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {announcements.map((a) => (
                    <div key={a.id} className="card" style={{ padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <div>
                        <strong>{a.epingle ? "📌 " : ""}{a.titre}</strong>
                        <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{a.texte}</p>
                      </div>
                      <button
                        type="button"
                        className="btn secondary small"
                        onClick={async () => {
                          const next = await deleteChurchAnnouncement(a.id);
                          setAnnouncements(next);
                          showMsg("🗑️ Annonce supprimée.");
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {canView("campaigns") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>✨ Pilotage Spirituel de la Semaine</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  <input className="v2-text-input" value={weeklyCfg.versetRef} onChange={(e) => setWeeklyCfg({ ...weeklyCfg, versetRef: e.target.value })} placeholder="Référence (ex. Psaume 119:105)" />
                  <textarea rows={2} className="v2-textarea" value={weeklyCfg.versetTexte} onChange={(e) => setWeeklyCfg({ ...weeklyCfg, versetTexte: e.target.value })} placeholder="Texte Louis Segond 1910..." />
                  <input className="v2-text-input" value={weeklyCfg.objectifSemaine} onChange={(e) => setWeeklyCfg({ ...weeklyCfg, objectifSemaine: e.target.value })} placeholder="Objectif spirituel de l'Église cette semaine" />
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const savedCfg = await saveWeeklySpiritualConfig(weeklyCfg);
                      setWeeklyCfg(savedCfg);
                      showMsg("✨ Verset et objectif de la semaine enregistrés !");
                    }}
                  >
                    Enregistrer le pilotage hebdomadaire
                  </button>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>🏆 Concours & Campagnes d'Église ({campaigns.length})</h3>
                <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
                  <input className="v2-text-input" placeholder="Nom du concours (ex. Semaine de la Jeunesse — Jean)" value={campTitle} onChange={(e) => setCampTitle(e.target.value)} />
                  <input className="v2-text-input" placeholder="Description / Récompense" value={campDesc} onChange={(e) => setCampDesc(e.target.value)} />
                  <select className="v2-select" value={campBook} onChange={(e) => setCampBook(e.target.value)}>
                    {BIBLE_66_BOOKS.map((b) => <option key={b.id} value={b.nom}>{b.nom}</option>)}
                  </select>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const res = await createChurchCampaign({ titre: campTitle, description: campDesc, livreCible: campBook });
                      if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                      setCampaigns(res.campaigns);
                      setCampTitle("");
                      setCampDesc("");
                      showMsg("🏆 Campagne créée !");
                    }}
                  >
                    Créer la campagne
                  </button>
                </div>
                {campaigns.map((c) => (
                  <div key={c.id} className="card" style={{ padding: 10, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div><strong>{c.titre}</strong> <span className="pill">{c.livreCible}</span><div className="muted" style={{ fontSize: 12 }}>{c.dateDebut} → {c.dateFin}</div></div>
                    <button type="button" className="btn secondary small" onClick={async () => { setCampaigns(await deleteChurchCampaign(c.id)); showMsg("🗑️ Campagne supprimée."); }}>Supprimer</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {canView("cms") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>📖 Éditeur Biblique Dynamique (Louis Segond 1910)</h3>
                <p className="muted" style={{ fontSize: 13 }}>Ajoutez des versets ou questions QCM de prédication sans redéployer le code.</p>
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <select className="v2-select" value={cmsType} onChange={(e) => setCmsType(e.target.value)}>
                      <option value="verset">Verset à retenir / Verset Mystère</option>
                      <option value="qcm">Question QCM</option>
                    </select>
                    <select className="v2-select" value={cmsBook} onChange={(e) => setCmsBook(e.target.value)}>
                      {BIBLE_66_BOOKS.map((b) => <option key={b.id} value={b.nom}>{b.nom}</option>)}
                    </select>
                    <input className="v2-text-input" placeholder="Référence (ex. Romains 8:28)" value={cmsRef} onChange={(e) => setCmsRef(e.target.value)} style={{ flex: 1 }} />
                  </div>
                  {cmsType === "verset" ? (
                    <textarea rows={3} className="v2-textarea" placeholder="Texte exact Louis Segond 1910..." value={cmsText} onChange={(e) => setCmsText(e.target.value)} />
                  ) : (
                    <>
                      <input className="v2-text-input" placeholder="Question biblique..." value={cmsQuestion} onChange={(e) => setCmsQuestion(e.target.value)} />
                      <input className="v2-text-input" placeholder="Option 1 (Bonne réponse)" value={cmsOpt0} onChange={(e) => setCmsOpt0(e.target.value)} />
                      <input className="v2-text-input" placeholder="Option 2" value={cmsOpt1} onChange={(e) => setCmsOpt1(e.target.value)} />
                      <input className="v2-text-input" placeholder="Option 3 (optionnel)" value={cmsOpt2} onChange={(e) => setCmsOpt2(e.target.value)} />
                      <input className="v2-text-input" placeholder="Option 4 (optionnel)" value={cmsOpt3} onChange={(e) => setCmsOpt3(e.target.value)} />
                    </>
                  )}
                  <input className="v2-text-input" placeholder="Explication pastorale / contexte" value={cmsExpl} onChange={(e) => setCmsExpl(e.target.value)} />
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const res = await addCustomBibleContent({
                        type: cmsType,
                        livre: cmsBook,
                        ref: cmsRef,
                        texte: cmsText,
                        question: cmsQuestion,
                        options: [cmsOpt0, cmsOpt1, cmsOpt2, cmsOpt3].filter(Boolean),
                        correctIndex: 0,
                        explication: cmsExpl
                      });
                      if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                      setCmsItems(res.contents);
                      setCmsRef(""); setCmsText(""); setCmsQuestion(""); setCmsOpt0(""); setCmsOpt1(""); setCmsOpt2(""); setCmsOpt3(""); setCmsExpl("");
                      showMsg("✅ Contenu biblique ajouté au catalogue en direct !");
                    }}
                  >
                    Enregistrer le contenu
                  </button>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Contenus CMS publiés ({cmsItems.length})</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {cmsItems.map((c) => (
                    <div key={c.id} className="card" style={{ padding: 10, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                      <div>
                        <span className="pill">{c.type.toUpperCase()}</span> <strong>{c.ref}</strong> ({c.livre})
                        <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{c.texte || c.question}</p>
                      </div>
                      <button type="button" className="btn secondary small" onClick={async () => { setCmsItems(await deleteCustomBibleContent(c.id)); showMsg("🗑️ Supprimé."); }}>Supprimer</button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {canView("moderation") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>🛡️ Liste Noire Dynamique (Mur de Prières)</h3>
                <p className="muted" style={{ fontSize: 13 }}>Mots ou expressions bloqués automatiquement avant toute publication (séparés par des virgules).</p>
                <textarea rows={2} className="v2-textarea" value={blacklistInput} onChange={(e) => setBlacklistInput(e.target.value)} />
                <button
                  type="button"
                  className="btn primary small"
                  style={{ marginTop: 8 }}
                  onClick={async () => {
                    const savedList = await saveDynamicBlacklist(blacklistInput);
                    setBlacklistInput(savedList.join(", "));
                    showMsg(`✅ ${savedList.length} mot(s) enregistré(s) dans le filtre.`);
                  }}
                >
                  Mettre à jour la liste noire
                </button>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>🕊️ Mur de Prières — Visibilité & Modération ({localPrayers.length})</h3>
                {localPrayers.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>Aucune prière enregistrée dans la base commune pour le moment.</p>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {[...localPrayers]
                      .sort((a, b) => (b.signaux || 0) - (a.signaux || 0))
                      .map((p) => (
                        <div key={p.id} className="card" style={{ padding: 10, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, opacity: p.masque ? 0.72 : 1 }}>
                          <div style={{ flex: 1, minWidth: "min(100%, 200px)" }}>
                            <strong>{p.auteur}</strong>{" "}
                            {p.masque ? (
                              <span className="badge" style={{ background: "#f1f5f9", color: "#475569" }}>🙈 Masquée</span>
                            ) : (
                              <span className="badge" style={{ background: "#dcfce7", color: "#15803d" }}>👁️ Visible</span>
                            )}{" "}
                            {p.signaux > 0 && <span className="badge" style={{ background: "#fee2e2", color: "#991b1b" }}>⚠️ {p.signaux} signal(s)</span>}
                            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{p.texte}</p>
                          </div>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn secondary small"
                              onClick={async () => {
                                const nextHidden = !p.masque;
                                await toggleCommunityPrayerVisibility(p.id, nextHidden);
                                setLocalPrayers((prev) => prev.map((x) => (x.id === p.id ? { ...x, masque: nextHidden } : x)));
                                showMsg(nextHidden ? "🙈 Prière masquée pour les utilisateurs." : "👁️ Prière rendue visible sur le Mur.");
                              }}
                            >
                              {p.masque ? "👁️ Afficher" : "🙈 Masquer"}
                            </button>
                            {p.signaux > 0 && (
                              <button
                                type="button"
                                className="btn secondary small"
                                onClick={async () => {
                                  await approveCommunityPrayer(p.id);
                                  setLocalPrayers((prev) => prev.map((x) => (x.id === p.id ? { ...x, signaux: 0, masque: false } : x)));
                                  showMsg("✅ Prière approuvée.");
                                }}
                              >
                                Approuver
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn secondary small"
                              onClick={async () => {
                                await deleteCommunityPrayerAdmin(p.id);
                                setLocalPrayers((prev) => prev.filter((x) => x.id !== p.id));
                                showMsg("🗑️ Prière supprimée.");
                              }}
                            >
                              Supprimer
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {canView("users") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>🛡️ Contrôle des Comptes Joueurs (Visibilité & Blocage)</h3>
                <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                  Masque un profil du classement public sans le supprimer, ou bloque/débloque un compte en un clic (motif communiqué à l'utilisateur).
                </p>
                <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
                  <span>Motif par défaut en cas de blocage de compte</span>
                  <input
                    className="v2-text-input"
                    value={blockReasonInput}
                    onChange={(e) => setBlockReasonInput(e.target.value)}
                    maxLength={200}
                  />
                </label>

                <h4 style={{ margin: "0 0 8px" }}>🏆 Comptes & Classement Grand Pèlerinage ({localLeaderboard.length})</h4>
                {localLeaderboard.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>Aucun joueur inscrit dans le classement réel pour le moment.</p>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {localLeaderboard.map((u, idx) => {
                      const entryUid = u.uid || u.id || null;
                      const entryName = u.nom || u.pseudo || "Pèlerin";
                      const entryXp = Number(u.xp ?? u.points) || 0;
                      const isBlocked = Boolean(entryUid && accountStatuses.blockedUids?.[entryUid]);
                      const isHidden = Boolean(entryUid && accountStatuses.hiddenLeaderboardUids?.[entryUid]);
                      return (
                        <div key={entryUid || idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "8px 10px", borderRadius: 10, background: isBlocked ? "rgba(239,68,68,0.10)" : "rgba(148,163,184,0.08)" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <strong>#{idx + 1}</strong>
                            <span>{u.avatar || "🌿"} <strong>{entryName}</strong> — {entryXp} XP</span>
                            {isBlocked && <span className="badge" style={{ background: "#fee2e2", color: "#991b1b" }}>🚫 Bloqué</span>}
                            {isHidden && <span className="badge" style={{ background: "#f1f5f9", color: "#475569" }}>🙈 Masqué</span>}
                          </div>
                          {entryUid && (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="btn secondary small"
                                onClick={async () => {
                                  const next = await setPlayerLeaderboardHidden(entryUid, { hidden: !isHidden, pseudo: entryName });
                                  setAccountStatuses(next);
                                  showMsg(!isHidden ? `🙈 ${entryName} masqué du classement.` : `👁️ ${entryName} réaffiché au classement.`);
                                }}
                              >
                                {isHidden ? "👁️ Afficher" : "🙈 Masquer"}
                              </button>
                              <button
                                type="button"
                                className="btn secondary small"
                                style={isBlocked ? { background: "#dcfce7", color: "#15803d" } : { background: "#fee2e2", color: "#991b1b" }}
                                onClick={async () => {
                                  const next = await setPlayerAccountBlocked(entryUid, {
                                    blocked: !isBlocked,
                                    pseudo: entryName,
                                    reason: blockReasonInput
                                  });
                                  setAccountStatuses(next);
                                  showMsg(!isBlocked ? `🚫 Compte ${entryName} bloqué.` : `✅ Compte ${entryName} débloqué !`);
                                }}
                              >
                                {isBlocked ? "✅ Débloquer" : "🚫 Bloquer"}
                              </button>
                              <button
                                type="button"
                                className="btn secondary small"
                                onClick={async () => {
                                  await removeLeaderboardEntry("classement_pelerins", entryUid);
                                  setLocalLeaderboard((prev) => prev.filter((x) => (x.uid || x.id) !== entryUid));
                                  showMsg("🗑️ Entrée retirée du classement.");
                                }}
                              >
                                Retirer
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {Object.keys(accountStatuses.blockedUids || {}).length > 0 && (
                <div className="card" style={{ borderColor: "#fca5a5" }}>
                  <h3 style={{ marginTop: 0 }}>🚫 Comptes Actuellement Bloqués ({Object.keys(accountStatuses.blockedUids).length})</h3>
                  <div style={{ display: "grid", gap: 8 }}>
                    {Object.entries(accountStatuses.blockedUids).map(([bUid, info]) => (
                      <div key={bUid} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(239,68,68,0.08)" }}>
                        <div>
                          <strong>{info?.pseudo || bUid.slice(0, 10)}</strong>
                          <p className="muted" style={{ margin: "2px 0 0", fontSize: 12 }}>{info?.reason}</p>
                        </div>
                        <button
                          type="button"
                          className="btn primary small"
                          onClick={async () => {
                            const next = await setPlayerAccountBlocked(bUid, { blocked: false, pseudo: info?.pseudo });
                            setAccountStatuses(next);
                            showMsg(`✅ Compte ${info?.pseudo || bUid.slice(0, 8)} débloqué !`);
                          }}
                        >
                          ✅ Débloquer ce compte
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="card">
                <h3 style={{ marginTop: 0 }}>📜 Classement Historique « Défi Jean » ({defiJeanBoard.length})</h3>
                <div style={{ display: "grid", gap: 6 }}>
                  {defiJeanBoard.length === 0 ? <p className="muted">Aucune entrée chargée ou hors-ligne.</p> : defiJeanBoard.map((j) => (
                    <div key={j.id} style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, padding: "6px 8px" }}>
                      <span><strong>{j.pseudo}</strong> — {j.scoreTotal} pts ({j.etoilesTotal}★)</span>
                      <button type="button" className="btn secondary small" onClick={async () => { await removeLeaderboardEntry("classement_defi_jean", j.id); setDefiJeanBoard((p) => p.filter((x) => x.id !== j.id)); showMsg("🗑️ Retiré."); }}>Retirer</button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>🔓 Pseudos Réservés ({registeredPseudos.length})</h3>
                <div style={{ display: "grid", gap: 6 }}>
                  {registeredPseudos.length === 0 ? <p className="muted">Connectez Firebase en ligne pour gérer les pseudos réservés.</p> : registeredPseudos.map((ps) => (
                    <div key={ps.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "6px 8px" }}>
                      <span>
                        <strong>{ps.pseudoOriginal || ps.id}</strong> (<code>{ps.uid?.slice(0, 8)}...</code>)
                        {ps.uid && accountStatuses.blockedUids?.[ps.uid] && (
                          <span className="badge" style={{ marginLeft: 6, background: "#fee2e2", color: "#991b1b" }}>🚫 Bloqué</span>
                        )}
                      </span>
                      <div style={{ display: "flex", gap: 6 }}>
                        {ps.uid && (
                          <button
                            type="button"
                            className="btn secondary small"
                            onClick={async () => {
                              const already = Boolean(accountStatuses.blockedUids?.[ps.uid]);
                              const next = await setPlayerAccountBlocked(ps.uid, {
                                blocked: !already,
                                pseudo: ps.pseudoOriginal || ps.id,
                                reason: blockReasonInput
                              });
                              setAccountStatuses(next);
                              showMsg(!already ? `🚫 Compte ${ps.pseudoOriginal || ps.id} bloqué.` : `✅ Compte ${ps.pseudoOriginal || ps.id} débloqué.`);
                            }}
                          >
                            {accountStatuses.blockedUids?.[ps.uid] ? "✅ Débloquer" : "🚫 Bloquer"}
                          </button>
                        )}
                        <button type="button" className="btn secondary small" onClick={async () => { await releaseReservedPseudo(ps.id); setRegisteredPseudos((p) => p.filter((x) => x.id !== ps.id)); showMsg("🔓 Pseudo libéré."); }}>Libérer</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {canView("groups") && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>⛪ Groupes d'Église ({cloudGroups.length})</h3>
              <div style={{ display: "grid", gap: 8 }}>
                {cloudGroups.length === 0 ? <p className="muted">Aucun groupe Cloud trouvé pour le moment.</p> : cloudGroups.map((g) => (
                  <div key={g.id || g.code} className="card" style={{ padding: 12, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <strong>{g.nom}</strong> <span className="pill">Code: {g.code}</span>
                      <div className="muted" style={{ fontSize: 12 }}>{(g.members || []).length} membre(s)</div>
                    </div>
                    <button type="button" className="btn secondary small" onClick={async () => { await deleteChurchGroupAdmin(g.code); setCloudGroups((prev) => prev.filter((x) => x.code !== g.code)); showMsg("🗑️ Groupe supprimé."); }}>Supprimer</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {canView("broadcast") && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>🔔 Diffuser une Notification / Alerte à Toute l'Église</h3>
              <p className="muted" style={{ fontSize: 13 }}>
                Publie immédiatement une alerte officielle visible sur l'Accueil et synchronisée dans `/annonces_eglise`. Statut Push FCM VAPID : {vapidReady.hasVapidKey ? "✅ Configuré" : "⚠️ En attente de VITE_FIREBASE_VAPID_KEY (mode In-App actif)"}.
              </p>
              <div style={{ display: "grid", gap: 8 }}>
                <input className="v2-text-input" placeholder="Titre de l'alerte" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} />
                <textarea rows={3} className="v2-textarea" placeholder="Message à diffuser..." value={notifBody} onChange={(e) => setNotifBody(e.target.value)} />
                <button
                  type="button"
                  className="btn primary small"
                  onClick={async () => {
                    const res = await broadcastGlobalNotification({ title: notifTitle, body: notifBody });
                    if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                    setNotifTitle(""); setNotifBody("");
                    showMsg("🔔 Notification globale diffusée !");
                  }}
                >
                  Diffuser à l'Église
                </button>
              </div>
            </div>
          )}

          {canView("rbac") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>🔐 Équipe d'Administration (RBAC)</h3>
                <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
                  <input className="v2-text-input" placeholder="Nom du responsable" value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} />
                  <input className="v2-text-input" placeholder="E-mail" value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} />
                  <input className="v2-text-input" placeholder="UID Firebase (requis pour synchronisation Firestore)" value={newAdminUid} onChange={(e) => setNewAdminUid(e.target.value)} />
                  <select className="v2-select" value={newAdminRole} onChange={(e) => setNewAdminRole(e.target.value)}>
                    <option value="enseignant">Enseignant (Jeux, Cartes, CMS & Annonces)</option>
                    <option value="moderateur">Modérateur (Prières, Joueurs & Groupes)</option>
                    <option value="super_admin">Super Administrateur (Accès complet)</option>
                  </select>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const res = await upsertAdminMember({ uid: newAdminUid || newAdminEmail, email: newAdminEmail, nom: newAdminName, role: newAdminRole });
                      if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                      setAdminTeam(res.team);
                      setNewAdminEmail(""); setNewAdminName(""); setNewAdminUid("");
                      showMsg("✅ Co-administrateur enregistré.");
                    }}
                  >
                    Ajouter / Mettre à jour
                  </button>
                </div>
                <div style={{ display: "grid", gap: 6 }}>
                  {adminTeam.map((m) => (
                    <div key={m.uid || m.email} style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, padding: "6px 8px" }}>
                      <span><strong>{m.nom}</strong> ({m.email}) · <span className="pill">{m.role}</span></span>
                      {m.role !== "super_admin" && (
                        <button type="button" className="btn secondary small" onClick={async () => { const res = await removeAdminMember(m.uid || m.email); if (res.ok) { setAdminTeam(res.team); showMsg("🗑️ Co-administrateur retiré."); } }}>Retirer</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>🧾 Journal d'Audit ({auditLogs.length})</h3>
                <div style={{ display: "grid", gap: 6, maxHeight: 260, overflowY: "auto" }}>
                  {auditLogs.map((l) => (
                    <div key={l.id} style={{ fontSize: 12, padding: "6px 8px", borderBottom: "1px solid var(--line)" }}>
                      <strong>{l.action}</strong> — {l.details} <span className="muted">({new Date(l.timestamp).toLocaleString("fr-FR")})</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {canView("system") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>🔐 Sécurité Admin &amp; Service Courriel</h3>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
                  Par sécurité, toute modification de mot de passe passe obligatoirement par un lien de confirmation envoyé dans votre boîte e-mail ({session.email}).
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={async () => {
                      if (!session?.email) return;
                      try {
                        await sendPelerinPasswordReset(session.email, { redirectPath: "/admin" });
                        showMsg(`✉️ Lien de confirmation envoyé à ${session.email} (vérifie aussi les spams).`);
                      } catch (err) {
                        showMsg("⚠️ " + (err?.message || "Impossible d'envoyer le lien de confirmation."));
                      }
                    }}
                  >
                    ✉️ Changer mon mot de passe admin (confirmation par e-mail)
                  </button>
                  <button
                    type="button"
                    className="btn secondary small"
                    disabled={mailHealthBusy}
                    onClick={async () => {
                      setMailHealthBusy(true);
                      try {
                        const res = await checkMailServerHealth();
                        setMailHealth(res);
                      } catch {
                        setMailHealth({ success: false, message: "Impossible de joindre /api/send-email." });
                      } finally {
                        setMailHealthBusy(false);
                      }
                    }}
                  >
                    {mailHealthBusy ? "Test en cours…" : "🩺 Tester le service d'envoi d'e-mails"}
                  </button>
                </div>
                {mailHealth && (() => {
                  const isLiveOk = Boolean(mailHealth.success && !mailHealth.simulated);
                  return (
                    <div
                      className={`callout ${isLiveOk ? "" : "danger"}`}
                      style={{ marginTop: 10, fontSize: 12.5 }}
                    >
                      <strong>{isLiveOk ? "✅ Service courriel opérationnel" : "⚠️ Action requise sur le service courriel"}</strong>
                      <p style={{ margin: "4px 0 0" }}>
                        {mailHealth.simulated
                          ? "Serveur /api/send-email injoignable depuis cet environnement local (vérifie en production sur Vercel)."
                          : (mailHealth.message || mailHealth.error)}
                      </p>
                      {mailHealth.senderEmail && (
                        <small style={{ opacity: 0.85 }}>Expéditeur configuré : {mailHealth.senderEmail}</small>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>🏛️ Identité de l'Application, Logo & Localisation (Map)</h3>
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 12.5 }}>
                      Ces informations sont synchronisées dans le cloud et visibles en direct par tous les utilisateurs (menu, page de présentation et fiche Église / Carte).
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => setAppIdentity({ ...DEFAULT_APP_IDENTITY })}
                  >
                    Valeurs par défaut
                  </button>
                </div>

                {/* Aperçu en direct du logo et de la carte d'identité */}
                <div className="admin-identity-preview">
                  <div className="admin-identity-logo-box">
                    {appIdentity.logoUrl ? (
                      <img src={appIdentity.logoUrl} alt={appIdentity.appName} className="admin-identity-logo-img" />
                    ) : (
                      <span style={{ fontSize: 22 }}>📖</span>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <strong style={{ display: "block", fontSize: 15 }}>
                      {appIdentity.appName} <span style={{ fontWeight: 500, opacity: 0.78 }}>{appIdentity.appSubtitle}</span>
                    </strong>
                    <div style={{ fontSize: 12.5, opacity: 0.85 }}>
                      {appIdentity.churchOwnerLabel} <strong>{appIdentity.churchName}</strong> · 📍 {appIdentity.cityCountry}
                    </div>
                  </div>
                  <a
                    href={buildGoogleMapsDirectionsUrl(appIdentity)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn secondary small"
                  >
                    🗺️ Tester le lien Map
                  </a>
                </div>

                <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Nom de l'application</span>
                      <input
                        className="v2-text-input"
                        maxLength={60}
                        value={appIdentity.appName || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, appName: e.target.value })}
                        placeholder="Le Grand Pèlerinage"
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Sous-titre de l'application</span>
                      <input
                        className="v2-text-input"
                        maxLength={60}
                        value={appIdentity.appSubtitle || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, appSubtitle: e.target.value })}
                        placeholder="de la Bible"
                      />
                    </label>
                  </div>

                  {/* Logo : téléversement compressé ou URL HTTPS */}
                  <div className="callout" style={{ display: "grid", gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>🖼️ Logo officiel (affiché dans le menu, l'accueil et la fiche Église)</strong>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        className="btn secondary small"
                        disabled={logoUploadBusy}
                        onClick={() => logoInputRef.current?.click()}
                      >
                        {logoUploadBusy ? "Compression…" : "📤 Importer un logo (PNG/JPG/WebP)"}
                      </button>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                        disabled={logoUploadBusy}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          setLogoUploadBusy(true);
                          try {
                            const dataUrl = await compressLogoFileToDataUrl(file);
                            setAppIdentity((prev) => ({ ...prev, logoUrl: dataUrl }));
                            showMsg("🖼️ Logo importé et optimisé ! Clique sur Enregistrer pour publier.");
                          } catch (err) {
                            showMsg("⚠️ " + (err?.message || "Impossible d'importer ce logo."));
                          } finally {
                            setLogoUploadBusy(false);
                          }
                        }}
                      />
                      {appIdentity.logoUrl && (
                        <button
                          type="button"
                          className="btn secondary small"
                          onClick={() => setAppIdentity((prev) => ({ ...prev, logoUrl: "" }))}
                        >
                          🗑️ Revenir à l'icône par défaut
                        </button>
                      )}
                    </div>
                    <input
                      className="v2-text-input"
                      aria-label="URL HTTPS du logo officiel"
                      placeholder="Ou coller une URL HTTPS d'image logo (ex. https://.../logo.png)"
                      value={appIdentity.logoUrl?.startsWith("data:") ? "" : (appIdentity.logoUrl || "")}
                      onChange={(e) => setAppIdentity({ ...appIdentity, logoUrl: e.target.value })}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Mention (ex. Propriété de l')</span>
                      <input
                        className="v2-text-input"
                        maxLength={40}
                        value={appIdentity.churchOwnerLabel || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, churchOwnerLabel: e.target.value })}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Nom de l'Église / Organisation</span>
                      <input
                        className="v2-text-input"
                        maxLength={100}
                        value={appIdentity.churchName || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, churchName: e.target.value })}
                      />
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>📍 Ville & Pays (affiché dans le menu)</span>
                      <input
                        className="v2-text-input"
                        maxLength={80}
                        value={appIdentity.cityCountry || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, cityCountry: e.target.value })}
                        placeholder="Issia · Côte d'Ivoire"
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>🏠 Adresse / Quartier / Repère</span>
                      <input
                        className="v2-text-input"
                        maxLength={180}
                        value={appIdentity.address || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, address: e.target.value })}
                        placeholder="Quartier ..., Issia, Côte d'Ivoire"
                      />
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>🗺️ Lien Google Maps (Partage / Itinéraire)</span>
                      <input
                        className="v2-text-input"
                        value={appIdentity.mapUrl || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, mapUrl: e.target.value })}
                        placeholder="https://maps.app.goo.gl/..."
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Latitude GPS (optionnel)</span>
                      <input
                        className="v2-text-input"
                        value={appIdentity.latitude || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, latitude: e.target.value })}
                        placeholder="ex. 6.4922"
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Longitude GPS (optionnel)</span>
                      <input
                        className="v2-text-input"
                        value={appIdentity.longitude || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, longitude: e.target.value })}
                        placeholder="ex. -6.5856"
                      />
                    </label>
                  </div>

                  {buildGoogleMapsEmbedUrl(appIdentity) && (
                    <div className="admin-map-preview-frame">
                      <iframe
                        title="Aperçu localisation Google Maps"
                        src={buildGoogleMapsEmbedUrl(appIdentity)}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  )}

                  <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                    <span>⏰ Horaires des cultes & réunions</span>
                    <input
                      className="v2-text-input"
                      maxLength={220}
                      value={appIdentity.serviceTimes || ""}
                      onChange={(e) => setAppIdentity({ ...appIdentity, serviceTimes: e.target.value })}
                      placeholder="Dimanche 08h30 (Culte) · Mercredi 18h30 (Étude biblique)"
                    />
                  </label>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>📞 Téléphone / WhatsApp Église</span>
                      <input
                        className="v2-text-input"
                        maxLength={40}
                        value={appIdentity.phone || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, phone: e.target.value })}
                        placeholder="+225 ..."
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>✉️ E-mail de contact</span>
                      <input
                        type="email"
                        className="v2-text-input"
                        maxLength={120}
                        value={appIdentity.email || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, email: e.target.value })}
                        placeholder="contact@eglise.org"
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>🌐 Site web / Facebook / YouTube (HTTPS)</span>
                      <input
                        className="v2-text-input"
                        value={appIdentity.websiteUrl || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, websiteUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>📖 Verset devise (menu & accueil)</span>
                      <input
                        className="v2-text-input"
                        maxLength={200}
                        value={appIdentity.mottoVerse || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, mottoVerse: e.target.value })}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                      <span>Référence du verset devise</span>
                      <input
                        className="v2-text-input"
                        maxLength={60}
                        value={appIdentity.mottoRef || ""}
                        onChange={(e) => setAppIdentity({ ...appIdentity, mottoRef: e.target.value })}
                      />
                    </label>
                  </div>

                  <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                    <span>📝 Présentation de l'église (affichée dans la fiche infos)</span>
                    <textarea
                      rows={2}
                      className="v2-textarea"
                      maxLength={280}
                      value={appIdentity.aboutDescription || ""}
                      onChange={(e) => setAppIdentity({ ...appIdentity, aboutDescription: e.target.value })}
                    />
                  </label>

                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const savedId = await saveAppIdentity(appIdentity);
                      setAppIdentity(savedId);
                      showMsg("🏛️ Identité, logo et localisation publiés pour tous les utilisateurs !");
                    }}
                  >
                    Enregistrer l'identité & la localisation (Map)
                  </button>
                </div>
              </div>

              {/* GESTIONNAIRE COMPLET DES TEXTES DU SITE VITRINE (AJOUTER, MODIFIER, SUPPRIMER) */}
              {(() => {
                const vit = { ...DEFAULT_VITRINE_CONFIG, ...(appIdentity.vitrine || {}) };
                const pillars = Array.isArray(vit.pillars) ? vit.pillars : DEFAULT_VITRINE_CONFIG.pillars;
                const customBlocks = Array.isArray(vit.customBlocks) ? vit.customBlocks : [];
                const updateVitrine = (patch) => {
                  setAppIdentity((prev) => ({
                    ...prev,
                    vitrine: { ...DEFAULT_VITRINE_CONFIG, ...(prev.vitrine || {}), ...patch }
                  }));
                };
                return (
                  <div className="card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
                      <h3 style={{ margin: 0 }}>✨ Gestion des Textes du Site Vitrine (Écran d'ouverture &amp; Présentation)</h3>
                      <button
                        type="button"
                        className="btn secondary small"
                        onClick={() => {
                          updateVitrine({ ...DEFAULT_VITRINE_CONFIG });
                          showMsg("↺ Textes du site vitrine réinitialisés (clique sur Publier pour appliquer).");
                        }}
                      >
                        ↺ Réinitialiser par défaut
                      </button>
                    </div>
                    <p className="muted" style={{ marginTop: 0, fontSize: 12.5 }}>
                      Modifie, ajoute ou supprime librement tous les textes visibles sur l'écran d'ouverture et sur la page Présentation du jeu. Synchronisé en temps réel pour tous les utilisateurs.
                    </p>

                    <div style={{ display: "grid", gap: 12 }}>
                      <strong style={{ fontSize: 13.5 }}>🌅 1. Textes de l'écran d'ouverture (Splash)</strong>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Badge haut gauche</span>
                          <input
                            className="v2-text-input"
                            value={vit.splashTopBadge}
                            onChange={(e) => updateVitrine({ splashTopBadge: e.target.value })}
                            placeholder="Aventure Biblique Interactive"
                          />
                        </label>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Sous-titre sous le titre</span>
                          <input
                            className="v2-text-input"
                            value={vit.splashSubtitle}
                            onChange={(e) => updateVitrine({ splashSubtitle: e.target.value })}
                            placeholder="de la Bible · 272 étapes & 17 jeux"
                          />
                        </label>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Texte du bouton Jouer</span>
                          <input
                            className="v2-text-input"
                            value={vit.splashPlayLabel}
                            onChange={(e) => updateVitrine({ splashPlayLabel: e.target.value })}
                            placeholder="JOUER"
                          />
                        </label>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Texte du bouton Connexion</span>
                          <input
                            className="v2-text-input"
                            value={vit.splashLoginLabel}
                            onChange={(e) => updateVitrine({ splashLoginLabel: e.target.value })}
                            placeholder="Se connecter / Créer un compte"
                          />
                        </label>
                      </div>
                      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={vit.showSplashVerse !== false}
                          onChange={(e) => updateVitrine({ showSplashVerse: e.target.checked })}
                        />
                        <span>Afficher le verset phare sur l'écran d'ouverture</span>
                      </label>

                      <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "2px 0" }} />
                      <strong style={{ fontSize: 13.5 }}>📖 2. Textes principaux de la page Présentation du jeu</strong>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Badge de présentation</span>
                          <input
                            className="v2-text-input"
                            value={vit.presBadge}
                            onChange={(e) => updateVitrine({ presBadge: e.target.value })}
                          />
                        </label>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Titre de la section Piliers</span>
                          <input
                            className="v2-text-input"
                            value={vit.presSectionTitle}
                            onChange={(e) => updateVitrine({ presSectionTitle: e.target.value })}
                          />
                        </label>
                        <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                          <span>Titre de la section Récompenses</span>
                          <input
                            className="v2-text-input"
                            value={vit.presRewardsTitle}
                            onChange={(e) => updateVitrine({ presRewardsTitle: e.target.value })}
                          />
                        </label>
                      </div>
                      <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                        <span>Accroche principale (Présentation)</span>
                        <textarea
                          className="v2-text-input"
                          rows={2}
                          value={vit.presTagline}
                          onChange={(e) => updateVitrine({ presTagline: e.target.value })}
                        />
                      </label>

                      <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "2px 0" }} />
                      <strong style={{ fontSize: 13.5 }}>🧱 3. Cartes / Piliers de présentation ({pillars.length}/12) — Modifier ou Supprimer</strong>
                      <div style={{ display: "grid", gap: 8 }}>
                        {pillars.map((p, idx) => (
                          <div key={p.id || idx} style={{ display: "grid", gap: 6, padding: 10, borderRadius: 10, border: "1px solid var(--line)", background: "var(--surface, rgba(148,163,184,0.06))" }}>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              <input
                                className="v2-text-input"
                                style={{ width: 64, textAlign: "center" }}
                                aria-label="Icône du pilier"
                                value={p.icone || "✨"}
                                onChange={(e) => {
                                  const next = pillars.map((item, i) => (i === idx ? { ...item, icone: e.target.value } : item));
                                  updateVitrine({ pillars: next });
                                }}
                              />
                              <input
                                className="v2-text-input"
                                style={{ flex: "1 1 200px" }}
                                aria-label="Titre du pilier"
                                value={p.titre || ""}
                                onChange={(e) => {
                                  const next = pillars.map((item, i) => (i === idx ? { ...item, titre: e.target.value } : item));
                                  updateVitrine({ pillars: next });
                                }}
                              />
                              <select
                                className="v2-text-input"
                                style={{ width: 120 }}
                                aria-label="Couleur du pilier"
                                value={p.couleur || "sky"}
                                onChange={(e) => {
                                  const next = pillars.map((item, i) => (i === idx ? { ...item, couleur: e.target.value } : item));
                                  updateVitrine({ pillars: next });
                                }}
                              >
                                <option value="sky">Bleu ciel</option>
                                <option value="emerald">Émeraude</option>
                                <option value="gold">Or</option>
                                <option value="rose">Rose</option>
                              </select>
                              <button
                                type="button"
                                className="btn secondary small"
                                style={{ color: "#dc2626" }}
                                onClick={() => {
                                  updateVitrine({ pillars: pillars.filter((_, i) => i !== idx) });
                                  showMsg("🗑️ Carte retirée (clique sur Publier pour enregistrer).");
                                }}
                              >
                                🗑️ Supprimer
                              </button>
                            </div>
                            <textarea
                              className="v2-text-input"
                              rows={2}
                              aria-label="Description du pilier"
                              value={p.texte || ""}
                              onChange={(e) => {
                                const next = pillars.map((item, i) => (i === idx ? { ...item, texte: e.target.value } : item));
                                updateVitrine({ pillars: next });
                              }}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Ajouter un nouveau pilier */}
                      <div style={{ display: "grid", gap: 8, padding: 10, borderRadius: 10, border: "1px dashed var(--line)" }}>
                        <strong style={{ fontSize: 12.5 }}>➕ Ajouter une carte sur la page Présentation</strong>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <input
                            className="v2-text-input"
                            style={{ width: 64, textAlign: "center" }}
                            placeholder="✨"
                            value={newPillarIcon}
                            onChange={(e) => setNewPillarIcon(e.target.value)}
                          />
                          <input
                            className="v2-text-input"
                            style={{ flex: "1 1 200px" }}
                            placeholder="Titre de la carte (ex: École du Dimanche)"
                            value={newPillarTitle}
                            onChange={(e) => setNewPillarTitle(e.target.value)}
                          />
                          <select
                            className="v2-text-input"
                            style={{ width: 120 }}
                            value={newPillarColor}
                            onChange={(e) => setNewPillarColor(e.target.value)}
                          >
                            <option value="sky">Bleu ciel</option>
                            <option value="emerald">Émeraude</option>
                            <option value="gold">Or</option>
                            <option value="rose">Rose</option>
                          </select>
                        </div>
                        <textarea
                          className="v2-text-input"
                          rows={2}
                          placeholder="Texte descriptif affiché aux visiteurs..."
                          value={newPillarText}
                          onChange={(e) => setNewPillarText(e.target.value)}
                        />
                        <div>
                          <button
                            type="button"
                            className="btn secondary small"
                            onClick={() => {
                              if (!newPillarTitle.trim() && !newPillarText.trim()) {
                                showMsg("Saisis un titre ou un texte avant d'ajouter la carte.");
                                return;
                              }
                              updateVitrine({
                                pillars: [
                                  ...pillars,
                                  {
                                    id: `pillar-${Date.now()}`,
                                    icone: newPillarIcon.trim() || "✨",
                                    titre: newPillarTitle.trim() || "Nouvelle rubrique",
                                    texte: newPillarText.trim(),
                                    couleur: newPillarColor
                                  }
                                ]
                              });
                              setNewPillarTitle("");
                              setNewPillarText("");
                              showMsg("✅ Carte ajoutée (clique sur Publier pour enregistrer).");
                            }}
                          >
                            ➕ Ajouter cette carte
                          </button>
                        </div>
                      </div>

                      <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "2px 0" }} />
                      <strong style={{ fontSize: 13.5 }}>📝 4. Blocs de textes libres / Annonces vitrine ({customBlocks.length}/12)</strong>
                      {customBlocks.length > 0 && (
                        <div style={{ display: "grid", gap: 8 }}>
                          {customBlocks.map((b, idx) => (
                            <div key={b.id || idx} style={{ display: "grid", gap: 6, padding: 10, borderRadius: 10, border: "1px solid var(--line)" }}>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                                <input
                                  className="v2-text-input"
                                  style={{ width: 140 }}
                                  placeholder="Badge (optionnel)"
                                  value={b.badge || ""}
                                  onChange={(e) => {
                                    const next = customBlocks.map((item, i) => (i === idx ? { ...item, badge: e.target.value } : item));
                                    updateVitrine({ customBlocks: next });
                                  }}
                                />
                                <input
                                  className="v2-text-input"
                                  style={{ flex: "1 1 180px" }}
                                  placeholder="Titre du bloc"
                                  value={b.titre || ""}
                                  onChange={(e) => {
                                    const next = customBlocks.map((item, i) => (i === idx ? { ...item, titre: e.target.value } : item));
                                    updateVitrine({ customBlocks: next });
                                  }}
                                />
                                <select
                                  className="v2-text-input"
                                  style={{ width: 155 }}
                                  value={b.target || "presentation"}
                                  onChange={(e) => {
                                    const next = customBlocks.map((item, i) => (i === idx ? { ...item, target: e.target.value } : item));
                                    updateVitrine({ customBlocks: next });
                                  }}
                                >
                                  <option value="presentation">Page Présentation</option>
                                  <option value="splash">Écran d'ouverture</option>
                                </select>
                                <button
                                  type="button"
                                  className="btn secondary small"
                                  style={{ color: "#dc2626" }}
                                  onClick={() => {
                                    updateVitrine({ customBlocks: customBlocks.filter((_, i) => i !== idx) });
                                    showMsg("🗑️ Bloc texte supprimé (clique sur Publier pour enregistrer).");
                                  }}
                                >
                                  🗑️ Supprimer
                                </button>
                              </div>
                              <textarea
                                className="v2-text-input"
                                rows={2}
                                value={b.texte || ""}
                                onChange={(e) => {
                                  const next = customBlocks.map((item, i) => (i === idx ? { ...item, texte: e.target.value } : item));
                                  updateVitrine({ customBlocks: next });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      <div style={{ display: "grid", gap: 8, padding: 10, borderRadius: 10, border: "1px dashed var(--line)" }}>
                        <strong style={{ fontSize: 12.5 }}>➕ Ajouter un texte / message sur le site vitrine</strong>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <input
                            className="v2-text-input"
                            style={{ width: 140 }}
                            placeholder="Badge (ex: Nouveauté)"
                            value={newBlockBadge}
                            onChange={(e) => setNewBlockBadge(e.target.value)}
                          />
                          <input
                            className="v2-text-input"
                            style={{ flex: "1 1 180px" }}
                            placeholder="Titre du message"
                            value={newBlockTitle}
                            onChange={(e) => setNewBlockTitle(e.target.value)}
                          />
                          <select
                            className="v2-text-input"
                            style={{ width: 155 }}
                            value={newBlockTarget}
                            onChange={(e) => setNewBlockTarget(e.target.value)}
                          >
                            <option value="presentation">Page Présentation</option>
                            <option value="splash">Écran d'ouverture</option>
                          </select>
                        </div>
                        <textarea
                          className="v2-text-input"
                          rows={2}
                          placeholder="Contenu du texte à afficher sur le site vitrine..."
                          value={newBlockText}
                          onChange={(e) => setNewBlockText(e.target.value)}
                        />
                        <div>
                          <button
                            type="button"
                            className="btn secondary small"
                            onClick={() => {
                              if (!newBlockTitle.trim() && !newBlockText.trim()) {
                                showMsg("Saisis un titre ou un contenu avant d'ajouter ce texte.");
                                return;
                              }
                              updateVitrine({
                                customBlocks: [
                                  ...customBlocks,
                                  {
                                    id: `block-${Date.now()}`,
                                    badge: newBlockBadge.trim(),
                                    titre: newBlockTitle.trim(),
                                    texte: newBlockText.trim(),
                                    target: newBlockTarget
                                  }
                                ]
                              });
                              setNewBlockBadge("");
                              setNewBlockTitle("");
                              setNewBlockText("");
                              showMsg("✅ Texte vitrine ajouté (clique sur Publier pour enregistrer).");
                            }}
                          >
                            ➕ Ajouter ce texte
                          </button>
                        </div>
                      </div>

                      <div>
                        <button
                          type="button"
                          className="btn primary small"
                          onClick={async () => {
                            const savedId = await saveAppIdentity(appIdentity);
                            setAppIdentity(savedId);
                            showMsg("✨ Textes du site vitrine publiés en direct pour tous les utilisateurs !");
                          }}
                        >
                          💾 Publier les textes du site vitrine
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="card">
                <h3 style={{ marginTop: 0 }}>⚙️ Paramètres Système & Maintenance</h3>
                <div style={{ display: "grid", gap: 10 }}>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>🚧 Mode Bannière d'Information / Maintenance</span>
                    <input type="checkbox" checked={systemFlags.maintenanceMode} onChange={(e) => setSystemFlags({ ...systemFlags, maintenanceMode: e.target.checked })} />
                  </label>
                  <input className="v2-text-input" value={systemFlags.maintenanceMessage} onChange={(e) => setSystemFlags({ ...systemFlags, maintenanceMessage: e.target.value })} />
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>🕊️ Autoriser les nouvelles publications sur le Mur de Prières</span>
                    <input type="checkbox" checked={systemFlags.prayersEnabled} onChange={(e) => setSystemFlags({ ...systemFlags, prayersEnabled: e.target.checked })} />
                  </label>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>👁️ Afficher le Mur de Prières dans Fraternité</span>
                    <input type="checkbox" checked={systemFlags.showPrayerWall !== false} onChange={(e) => setSystemFlags({ ...systemFlags, showPrayerWall: e.target.checked })} />
                  </label>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>🏆 Afficher le Podium & Classement Fraternel</span>
                    <input type="checkbox" checked={systemFlags.showLeaderboard !== false} onChange={(e) => setSystemFlags({ ...systemFlags, showLeaderboard: e.target.checked })} />
                  </label>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>⛪ Afficher les Groupes d'Église & Défis collectifs</span>
                    <input type="checkbox" checked={systemFlags.showChurchGroups !== false} onChange={(e) => setSystemFlags({ ...systemFlags, showChurchGroups: e.target.checked })} />
                  </label>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>🤝 Autoriser les Duels Bibliques</span>
                    <input type="checkbox" checked={systemFlags.duelsEnabled} onChange={(e) => setSystemFlags({ ...systemFlags, duelsEnabled: e.target.checked })} />
                  </label>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>☀️ Activer le Défi du Jour</span>
                    <input type="checkbox" checked={systemFlags.dailyChallengeEnabled !== false} onChange={(e) => setSystemFlags({ ...systemFlags, dailyChallengeEnabled: e.target.checked })} />
                  </label>

                  <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "6px 0" }} />
                  <strong style={{ fontSize: 14 }}>🌱 Mode Découverte Invité (Quotas avant inscription)</strong>
                  <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>🔒 Encadrer l'accès invité (incitation à créer un compte gratuit)</span>
                    <input
                      type="checkbox"
                      checked={systemFlags.guestLimitsEnabled !== false}
                      onChange={(e) => setSystemFlags({ ...systemFlags, guestLimitsEnabled: e.target.checked })}
                    />
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 175px), 1fr))", gap: 10 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                      <span>Étapes gratuites (Époque 1)</span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        className="v2-text-input"
                        value={systemFlags.guestMaxFreeStages ?? 3}
                        onChange={(e) => setSystemFlags({ ...systemFlags, guestMaxFreeStages: Number(e.target.value) })}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                      <span>Mini-jeux découverte / jour</span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        className="v2-text-input"
                        value={systemFlags.guestMaxDailyMiniGames ?? 2}
                        onChange={(e) => setSystemFlags({ ...systemFlags, guestMaxDailyMiniGames: Number(e.target.value) })}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                      <span>Notes Carnet d'essai</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        className="v2-text-input"
                        value={systemFlags.guestMaxCarnetNotes ?? 1}
                        onChange={(e) => setSystemFlags({ ...systemFlags, guestMaxCarnetNotes: Number(e.target.value) })}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                      <span>Versets Mémorisation d'essai</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        className="v2-text-input"
                        value={systemFlags.guestMaxLeitnerVerses ?? 2}
                        onChange={(e) => setSystemFlags({ ...systemFlags, guestMaxLeitnerVerses: Number(e.target.value) })}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                      <span>Cartes Bénédiction offertes</span>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        className="v2-text-input"
                        value={systemFlags.guestMaxBlessingDownloads ?? 1}
                        onChange={(e) => setSystemFlags({ ...systemFlags, guestMaxBlessingDownloads: Number(e.target.value) })}
                      />
                    </label>
                  </div>

                  <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "6px 0" }} />
                  <strong style={{ fontSize: 14 }}>🔔 Push Distants Web (Clé publique VAPID Firebase)</strong>
                  <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                    Clé publique générée dans Firebase Console → Paramètres du projet (`defi-jean`) → Cloud Messaging → Certificats Push Web. Visible uniquement ici côté administration.
                  </p>
                  <input
                    className="v2-text-input"
                    placeholder="Clé publique Web Push VAPID (optionnelle si VITE_FIREBASE_VAPID_KEY est déjà dans Vercel)"
                    value={systemFlags.webPushVapidKey || ""}
                    onChange={(e) => setSystemFlags({ ...systemFlags, webPushVapidKey: e.target.value })}
                  />

                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const savedF = await saveSystemFlags(systemFlags);
                      setSystemFlags(savedF);
                      showMsg("⚙️ Paramètres système et quotas invités enregistrés !");
                    }}
                  >
                    Appliquer les paramètres
                  </button>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>💾 Sauvegardes & Exports</h3>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={() => {
                      const backup = buildFullAdminBackupPayload({ leaderboard: localLeaderboard, defiJeanBoard, cloudGroups, prayersCount: localPrayers.length });
                      triggerFileDownload(`eeag-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json");
                      showMsg("💾 Backup JSON téléchargé !");
                    }}
                  >
                    Télécharger Backup Complet (JSON)
                  </button>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => {
                      const csv = exportLeaderboardCsv(localLeaderboard);
                      triggerFileDownload(`eeag-classement-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8");
                      showMsg("📊 Export CSV téléchargé !");
                    }}
                  >
                    Exporter Classement (CSV)
                  </button>
                </div>
              </div>
            </div>
          )}

          {canView("games") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  <h3 style={{ margin: 0 }}>🎮 Studio des Jeux — Activation & Réglages</h3>
                  <span className="pill">
                    {Object.values(gamesConfig.enabledGames || {}).filter(Boolean).length}/{ADMIN_GAMES_LIST.length} jeux actifs
                  </span>
                </div>
                <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                  Activez ou masquez chaque mini-jeu, mettez un jeu en vedette et ajustez le multiplicateur d'XP pour les défis spéciaux.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 8, marginBottom: 12 }}>
                  {ADMIN_GAMES_LIST.map((g) => (
                    <label
                      key={g.id}
                      className="card"
                      style={{ padding: 10, margin: 0, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, cursor: "pointer" }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{g.label}</span>
                      <input
                        type="checkbox"
                        checked={gamesConfig.enabledGames?.[g.id] !== false}
                        onChange={(e) =>
                          setGamesConfig((prev) => ({
                            ...prev,
                            enabledGames: { ...(prev.enabledGames || {}), [g.id]: e.target.checked }
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10, marginBottom: 12 }}>
                  <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 700 }}>
                    <span>⭐ Jeu mis en vedette dans l'accueil Jeux</span>
                    <select
                      className="v2-select"
                      value={gamesConfig.featuredGameId || "daily"}
                      onChange={(e) => setGamesConfig((prev) => ({ ...prev, featuredGameId: e.target.value }))}
                    >
                      {ADMIN_GAMES_LIST.filter((g) => !["arena", "books66"].includes(g.id)).map((g) => (
                        <option key={g.id} value={g.id}>{g.label}</option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 700 }}>
                    <span>✨ Multiplicateur XP global (Jeux)</span>
                    <select
                      className="v2-select"
                      value={String(gamesConfig.xpMultiplier || 1)}
                      onChange={(e) => setGamesConfig((prev) => ({ ...prev, xpMultiplier: Number(e.target.value) || 1 }))}
                    >
                      <option value="1">1x — Barème standard</option>
                      <option value="1.5">1.5x — Week-end biblique</option>
                      <option value="2">2x — Grande campagne / Concours</option>
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  className="btn primary small"
                  onClick={async () => {
                    const saved = await saveGamesAdminConfig(gamesConfig);
                    setGamesConfig(saved);
                    showMsg("✅ Studio des Jeux enregistré et appliqué en direct !");
                  }}
                >
                  Enregistrer la configuration des jeux
                </button>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>➕ Créer un Niveau / Contenu de Jeu Personnalisé</h3>
                <p className="muted" style={{ fontSize: 13 }}>
                  Enrichissez immédiatement les jeux avec des passages vérifiés Louis Segond 1910.
                </p>
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <select className="v2-select" value={gameContentType} onChange={(e) => setGameContentType(e.target.value)}>
                      <option value="whoami">🕵️ Qui suis-je ? (Personnage + 3 indices)</option>
                      <option value="listen">🔊 Écoute & Reconnais (Audio + Question)</option>
                      <option value="chrono">⏳ Chronologie Biblique (Événements ordonnés)</option>
                      <option value="pairs">🔗 Les Paires de la Parole (Associations)</option>
                      <option value="verset">✨ Le Verset Mystère</option>
                      <option value="qcm">📖 Question QCM</option>
                    </select>
                    <select className="v2-select" value={gameBook} onChange={(e) => setGameBook(e.target.value)}>
                      {BIBLE_66_BOOKS.map((b) => <option key={b.id} value={b.nom}>{b.nom}</option>)}
                    </select>
                    <input
                      className="v2-text-input"
                      placeholder="Référence exacte (ex. Genèse 6:14)"
                      value={gameRef}
                      onChange={(e) => setGameRef(e.target.value)}
                      style={{ flex: 1, minWidth: 180 }}
                    />
                  </div>

                  {gameContentType === "whoami" && (
                    <>
                      <input
                        className="v2-text-input"
                        placeholder="Personnage réponse (ex. Noé)"
                        value={gameAnswer}
                        onChange={(e) => setGameAnswer(e.target.value)}
                      />
                      <textarea
                        rows={3}
                        className="v2-textarea"
                        placeholder={"3 indices progressifs (1 par ligne) :\nJ'ai reçu l'ordre de bâtir une arche\nHuit personnes ont été sauvées avec moi\nUne colombe m'a rapporté un rameau d'olivier"}
                        value={gameCluesText}
                        onChange={(e) => setGameCluesText(e.target.value)}
                      />
                      <input
                        className="v2-text-input"
                        placeholder="4 choix séparés par une virgule (ex. Noé, Moïse, Abraham, David)"
                        value={gameOptionsText}
                        onChange={(e) => setGameOptionsText(e.target.value)}
                      />
                    </>
                  )}

                  {gameContentType === "listen" && (
                    <>
                      <textarea
                        rows={3}
                        className="v2-textarea"
                        placeholder="Texte lu par synthèse vocale (Louis Segond 1910)..."
                        value={gameAudioText}
                        onChange={(e) => setGameAudioText(e.target.value)}
                      />
                      <input
                        className="v2-text-input"
                        placeholder="Question posée au joueur après l'écoute..."
                        value={gameTitle}
                        onChange={(e) => setGameTitle(e.target.value)}
                      />
                      <input
                        className="v2-text-input"
                        placeholder="Choix séparés par une virgule (le 1er choix est la bonne réponse)"
                        value={gameOptionsText}
                        onChange={(e) => setGameOptionsText(e.target.value)}
                      />
                    </>
                  )}

                  {gameContentType === "chrono" && (
                    <>
                      <input
                        className="v2-text-input"
                        placeholder="Titre de la séquence chronologique (ex. Voyages de l'apôtre Paul)"
                        value={gameTitle}
                        onChange={(e) => setGameTitle(e.target.value)}
                      />
                      <textarea
                        rows={4}
                        className="v2-textarea"
                        placeholder={"Événements dans l'ordre exact (1 par ligne, référence optionnelle après |) :\nConversion sur le chemin de Damas | Actes 9:3\nPremier voyage missionnaire à Chypre | Actes 13:4\nConcile de Jérusalem | Actes 15:6"}
                        value={gameLinesText}
                        onChange={(e) => setGameLinesText(e.target.value)}
                      />
                    </>
                  )}

                  {gameContentType === "pairs" && (
                    <>
                      <input
                        className="v2-text-input"
                        placeholder="Titre du thème (ex. Rois d'Israël & Faits marquants)"
                        value={gameTitle}
                        onChange={(e) => setGameTitle(e.target.value)}
                      />
                      <textarea
                        rows={4}
                        className="v2-textarea"
                        placeholder={"Paires (1 par ligne au format Gauche | Droite, minimum 3) :\nSalomon | Construction du Temple\nÉzéchias | Prière face à Sennachérib\nJosias | Redécouverte du livre de la loi"}
                        value={gameLinesText}
                        onChange={(e) => setGameLinesText(e.target.value)}
                      />
                    </>
                  )}

                  {gameContentType === "verset" && (
                    <textarea
                      rows={3}
                      className="v2-textarea"
                      placeholder="Texte exact Louis Segond 1910 pour Le Verset Mystère..."
                      value={gameAudioText}
                      onChange={(e) => setGameAudioText(e.target.value)}
                    />
                  )}

                  {gameContentType === "qcm" && (
                    <>
                      <input
                        className="v2-text-input"
                        placeholder="Question biblique..."
                        value={gameTitle}
                        onChange={(e) => setGameTitle(e.target.value)}
                      />
                      <input
                        className="v2-text-input"
                        placeholder="Choix séparés par une virgule (le 1er choix est la bonne réponse)"
                        value={gameOptionsText}
                        onChange={(e) => setGameOptionsText(e.target.value)}
                      />
                    </>
                  )}

                  <input
                    className="v2-text-input"
                    placeholder="Explication pédagogique affichée après la réponse (Louis Segond 1910)"
                    value={gameExpl}
                    onChange={(e) => setGameExpl(e.target.value)}
                  />
                  <button type="button" className="btn primary small" onClick={handleCreateGameContent}>
                    Publier dans le Studio des Jeux
                  </button>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>📚 Niveaux Personnalisés Actifs ({cmsItems.length})</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {cmsItems.length === 0 ? (
                    <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                      Aucun niveau personnalisé ajouté pour le moment. Les pools natifs restent actifs.
                    </p>
                  ) : (
                    cmsItems.map((c) => (
                      <div key={c.id} className="card" style={{ padding: 10, margin: 0, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                        <div>
                          <span className="pill">{String(c.type || "cms").toUpperCase()}</span>{" "}
                          <strong>{c.titre || c.reponse || c.ref}</strong> <span className="muted">({c.livre} · {c.ref})</span>
                          <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                            {c.texte || c.question || c.audioText || c.explication}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn secondary small"
                          onClick={async () => {
                            setCmsItems(await deleteCustomBibleContent(c.id));
                            showMsg("🗑️ Contenu de jeu supprimé.");
                          }}
                        >
                          Supprimer
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {canView("blessings") && (
            <div style={{ display: "grid", gap: 14 }}>
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  <h3 style={{ margin: 0 }}>🕊️ Paramètres des Cartes de Bénédiction</h3>
                  <span className="pill">
                    {blessingsConfig.cards.length} cartes · {blessingsConfig.themes.length} thèmes
                  </span>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 700 }}>
                    <span>✍️ Dédicace d'encouragement par défaut</span>
                    <input
                      className="v2-text-input"
                      value={blessingsConfig.defaultDedication || ""}
                      onChange={(e) => setBlessingsConfig((prev) => ({ ...prev, defaultDedication: e.target.value }))}
                    />
                  </label>
                  <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 700 }}>
                    <span>⛪ En-tête / Signature de l'Église sur l'image HD</span>
                    <input
                      className="v2-text-input"
                      value={blessingsConfig.churchSubtitle || ""}
                      onChange={(e) => setBlessingsConfig((prev) => ({ ...prev, churchSubtitle: e.target.value }))}
                    />
                  </label>
                  <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 700 }}>
                    <span>🔗 URL d'invitation imprimée en pied de carte & WhatsApp</span>
                    <input
                      className="v2-text-input"
                      value={blessingsConfig.shareUrl || ""}
                      onChange={(e) => setBlessingsConfig((prev) => ({ ...prev, shareUrl: e.target.value }))}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const saved = await saveBlessingCardSettings(blessingsConfig);
                      setBlessingsConfig(saved);
                      showMsg("✅ Paramètres des Cartes de Bénédiction enregistrés !");
                    }}
                  >
                    Enregistrer les paramètres des cartes
                  </button>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>🎨 Ambiances Visuelles des Cartes ({blessingsConfig.themes.length})</h3>
                <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
                  <input
                    className="v2-text-input"
                    placeholder="Nom de la nouvelle ambiance (ex. Aube Dorée)"
                    value={blThemeNom}
                    onChange={(e) => setBlThemeNom(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
                      <span>Fond 1</span>
                      <input type="color" value={blThemeBg1} onChange={(e) => setBlThemeBg1(e.target.value)} />
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
                      <span>Fond 2</span>
                      <input type="color" value={blThemeBg2} onChange={(e) => setBlThemeBg2(e.target.value)} />
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
                      <span>Cadre Or</span>
                      <input type="color" value={blThemeGold} onChange={(e) => setBlThemeGold(e.target.value)} />
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
                      <span>Accent</span>
                      <input type="color" value={blThemeAccent} onChange={(e) => setBlThemeAccent(e.target.value)} />
                    </label>
                    <span
                      style={{
                        padding: "6px 12px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 700,
                        background: `linear-gradient(135deg, ${blThemeBg1}, ${blThemeBg2})`,
                        border: `2px solid ${blThemeGold}`,
                        color: blThemeAccent
                      }}
                    >
                      Aperçu · {blThemeNom || "Thème"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const res = await addAdminBlessingTheme({
                        nom: blThemeNom,
                        bg1: blThemeBg1,
                        bg2: blThemeBg2,
                        gold: blThemeGold,
                        accent: blThemeAccent
                      });
                      if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                      setBlessingsConfig(res.config);
                      setBlThemeNom("");
                      showMsg("🎨 Ambiance ajoutée aux cartes de bénédiction !");
                    }}
                  >
                    Ajouter le thème visuel
                  </button>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {blessingsConfig.themes.map((t) => (
                    <div
                      key={t.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "6px 10px",
                        borderRadius: 10,
                        background: `linear-gradient(135deg, ${t.bg1}, ${t.bg2})`,
                        border: `1.5px solid ${t.gold}`,
                        color: "#fff",
                        fontSize: 12,
                        fontWeight: 700
                      }}
                    >
                      <span style={{ color: t.accent }}>{t.nom}</span>
                      <button
                        type="button"
                        className="btn secondary small"
                        aria-label={`Supprimer le thème ${t.nom}`}
                        style={{
                          padding: "2px 7px",
                          fontSize: 11,
                          background: "rgba(15, 23, 42, 0.78)",
                          color: "#ffffff",
                          borderColor: "rgba(255, 255, 255, 0.4)"
                        }}
                        onClick={async () => {
                          const res = await deleteAdminBlessingTheme(t.id);
                          if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                          setBlessingsConfig(res.config);
                          showMsg("🗑️ Thème retiré.");
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>➕ Ajouter une Carte de Bénédiction (Louis Segond 1910)</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input
                      className="v2-text-input"
                      placeholder="Référence (ex. Psaume 121:1-2)"
                      value={blCardRef}
                      onChange={(e) => setBlCardRef(e.target.value)}
                      style={{ flex: 1, minWidth: 160 }}
                    />
                    <input
                      className="v2-text-input"
                      placeholder="Thème court (ex. Protection divine)"
                      value={blCardTheme}
                      onChange={(e) => setBlCardTheme(e.target.value)}
                      style={{ flex: 1, minWidth: 160 }}
                    />
                  </div>
                  <textarea
                    rows={3}
                    className="v2-textarea"
                    placeholder="Verset exact Louis Segond 1910..."
                    value={blCardText}
                    onChange={(e) => setBlCardText(e.target.value)}
                  />
                  <input
                    className="v2-text-input"
                    placeholder="Message fraternel associé (affiché dans Fraternité)"
                    value={blCardMsg}
                    onChange={(e) => setBlCardMsg(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={async () => {
                      const res = await addAdminBlessingCard({
                        ref: blCardRef,
                        theme: blCardTheme,
                        texte: blCardText,
                        message: blCardMsg
                      });
                      if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                      setBlessingsConfig(res.config);
                      setBlCardRef("");
                      setBlCardTheme("");
                      setBlCardText("");
                      setBlCardMsg("");
                      showMsg("🕊️ Nouvelle carte de bénédiction publiée !");
                    }}
                  >
                    Publier la carte de bénédiction
                  </button>
                </div>
              </div>

              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  <h3 style={{ margin: 0 }}>🗂️ Catalogue des Cartes ({blessingsConfig.cards.length})</h3>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={async () => {
                      const reset = await resetAdminBlessingCards();
                      setBlessingsConfig(reset);
                      showMsg("🔄 Cartes et thèmes par défaut restaurés !");
                    }}
                  >
                    Réinitialiser par défaut
                  </button>
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  {blessingsConfig.cards.map((c) => (
                    <div key={c.id} className="card" style={{ padding: 10, margin: 0, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                      <div style={{ flex: "1 1 240px" }}>
                        <strong>{c.ref}</strong> <span className="pill">{c.theme}</span>
                        <p style={{ margin: "6px 0 4px", fontSize: 13 }}>« {c.texte} »</p>
                        {c.message && <p className="muted" style={{ margin: 0, fontSize: 12 }}>💬 {c.message}</p>}
                      </div>
                      <button
                        type="button"
                        className="btn secondary small"
                        onClick={async () => {
                          const res = await deleteAdminBlessingCard(c.id);
                          if (!res.ok) { showMsg("⚠️ " + res.error); return; }
                          setBlessingsConfig(res.config);
                          showMsg("🗑️ Carte retirée.");
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {statusToast && (
        <div className="toast">
          <span>{statusToast}</span>
        </div>
      )}
    </div>
  );
}

