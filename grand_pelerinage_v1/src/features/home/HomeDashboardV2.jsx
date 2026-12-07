import React from "react";
import { getCurrentHonoraryTitle, getActiveMissions, getCollectionsStatus } from "../../services/gamificationEngine.js";

export default function HomeDashboardV2({
  pelerinName = "Pèlerin",
  xp = 0,
  streak = 0,
  completedStages = [],
  totalStages = 148,
  dueMemorizationCount = 0,
  masteredVersesCount = 0,
  todayChallengeDone = false,
  bibleChaptersRead = 0,
  prayerShared = false,
  weeklyGroupDone = false,
  collectionStats = {},
  nextStage = null,
  announcements = [],
  campaigns = [],
  weeklySpiritual = null,
  dailyChallengeEnabled = true,
  onResumeStage,
  onNavigate,
  onOpenMemorization
}) {
  const titleInfo = getCurrentHonoraryTitle({
    xp,
    stagesCount: completedStages.length,
    memorizedCount: masteredVersesCount
  });
  const missions = getActiveMissions({
    todayChallengeDone,
    dueMemorizationCount,
    stagesToday: completedStages.length > 0 ? 1 : 0,
    weeklyGroupDone,
    bibleChaptersRead,
    prayerShared
  });
  const collections = getCollectionsStatus(collectionStats);
  const unlockedCollections = collections.filter((c) => c.unlocked).length;
  const globalPct = Math.min(100, Math.round((completedStages.length / Math.max(1, totalStages)) * 100));

  return (
    <div className="v2-home-dashboard fade-in" style={{ marginBottom: 14 }}>
      {/* Synthèse rapide & accès directs sans encombrement */}
      <div className="card v2-welcome-card v2-welcome-compact">
        <div className="v2-welcome-top">
          <div className="v2-welcome-identity">
            <span className="pill">{titleInfo.current.icone} {titleInfo.current.nom}</span>
            <span className="v2-global-progress-chip">
              Progression : <strong>{globalPct}%</strong> ({completedStages.length}/{totalStages})
            </span>
          </div>
          <div className="v2-welcome-actions">
            {nextStage && (
              <button type="button" className="btn primary small" onClick={() => onResumeStage?.(nextStage)}>
                🗺️ Continuer
              </button>
            )}
            <button type="button" className="btn secondary small" onClick={() => onNavigate?.("Jeux")}>
              🎮 17 Jeux
            </button>
            {dailyChallengeEnabled && !todayChallengeDone && (
              <button type="button" className="btn secondary small" onClick={() => onNavigate?.("Jeux")}>
                ☀️ Défi du Jour
              </button>
            )}
          </div>
        </div>
        <div className="v2-progress-bar-thin" aria-label={`Progression générale ${globalPct}%`}>
          <div style={{ width: `${globalPct}%` }} />
        </div>
        {titleInfo.next && (
          <p className="muted v2-next-rank-line">
            Prochain rang : {titleInfo.next.icone} <strong>{titleInfo.next.nom}</strong> ({titleInfo.next.minXp} XP · {titleInfo.next.minStages} étapes)
          </p>
        )}
      </div>

      {/* Grille Synthèse Quotidienne épurée */}
      <div className="v2-dashboard-grid">
        <div className="card v2-mini-panel">
          <div className="v2-panel-head">
            <h4 style={{ margin: 0 }}>🎯 Missions du jour</h4>
            <span className="muted" style={{ fontSize: 11.5 }}>
              {missions.filter((m) => m.done).length}/{missions.length} faites
            </span>
          </div>
          <div className="v2-missions-list">
            {missions.map((m) => (
              <div key={m.id} className={`v2-mission-row ${m.done ? "is-done" : ""}`}>
                <span className="v2-mission-title">{m.done ? "✅" : m.icone} {m.titre}</span>
                <span className="badge v2-mission-reward">{m.rewardLabel}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card v2-mini-panel">
          <h4 style={{ margin: "0 0 8px" }}>🌱 Versets &amp; Communauté</h4>
          <div className="v2-quick-kpis">
            <span>🔥 <strong>{streak} j</strong></span>
            <span>🌱 <strong>{dueMemorizationCount}</strong> à réviser</span>
            <span>🏆 <strong>{unlockedCollections}/{collections.length}</strong> collections</span>
          </div>
          <div className="v2-panel-actions">
            <button type="button" className="btn small primary" onClick={onOpenMemorization}>
              🌱 Mes Versets ({dueMemorizationCount})
            </button>
            <button type="button" className="btn small secondary" onClick={() => onNavigate?.("Fraternité")}>
              ⛪ Groupes
            </button>
            <button type="button" className="btn small secondary" onClick={() => onNavigate?.("Profil")}>
              🏆 Profil
            </button>
          </div>
        </div>
      </div>

      {weeklySpiritual && weeklySpiritual.versetRef && (
        <div className="callout" style={{ marginTop: 10 }}>
          <strong>✨ Semaine ({weeklySpiritual.versetRef}) :</strong> « {weeklySpiritual.versetTexte} »
        </div>
      )}

      {announcements.length > 0 && (
        <div className="callout" style={{ marginTop: 10 }}>
          <strong>📢 {announcements[0].titre}</strong> — {announcements[0].texte}
        </div>
      )}

      {Array.isArray(campaigns) && campaigns.length > 0 && (
        <div className="callout" style={{ marginTop: 10, borderColor: "#f59e0b" }}>
          <strong>🎯 Campagne : {campaigns[0].titre}</strong>{" "}
          <span className="pill" style={{ marginLeft: 4 }}>{campaigns[0].livreCible}</span>
        </div>
      )}
    </div>
  );
}

