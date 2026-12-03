import React, { useState, useRef } from "react";
import {
  COLLECTIVE_CHALLENGES,
  createCloudChurchGroup,
  joinCloudChurchGroup,
  contributeCollectiveChallenge
} from "../../services/churchGroupCloud.js";
import { canGuestUseFeature, DEFAULT_GUEST_POLICY } from "../../services/guestAccess.js";

const LEADERBOARD_MODES = [
  { id: "general", label: "🏆 Général (XP)" },
  { id: "stages", label: "🗺️ Étapes" },
  { id: "pearls", label: "💎 Perles" },
  { id: "group", label: "⛪ Groupe d'Église" },
  { id: "memo", label: "🌱 Mémorisation" }
];

export default function CommunityGroupsV2({
  pelerinName = "Pèlerin",
  uid = null,
  xp = 0,
  pearls = 0,
  completedStagesCount = 0,
  memorizedCount = 0,
  churchGroup,
  leaderboard = [],
  onGroupUpdated,
  onToast,
  isGuest = false,
  guestPolicy = DEFAULT_GUEST_POLICY,
  onRequireAuth = null
}) {
  const [groupNameInput, setGroupNameInput] = useState("Assemblée de la Grâce — Issia");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [lbMode, setLbMode] = useState("general");
  const [busy, setBusy] = useState(false);
  const lastContributeAtRef = useRef({});

  const ensureCommunityMember = () => {
    const check = canGuestUseFeature("community_group", isGuest, {}, guestPolicy);
    if (!check.allowed) {
      onRequireAuth?.(check);
      return false;
    }
    return true;
  };

  const handleCreate = async () => {
    if (!ensureCommunityMember()) return;
    setBusy(true);
    try {
      const created = await createCloudChurchGroup({
        nom: groupNameInput,
        ownerName: pelerinName,
        uid
      });
      onGroupUpdated?.(created);
      onToast?.(`⛪ Groupe créé ! Code d'invitation : ${created.code}`);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!ensureCommunityMember()) return;
    setBusy(true);
    try {
      const res = await joinCloudChurchGroup({
        code: joinCodeInput,
        memberName: pelerinName,
        memberStats: { xp, memorized: memorizedCount }
      });
      if (!res.ok) {
        onToast?.(res.error);
        return;
      }
      onGroupUpdated?.(res.group);
      setJoinCodeInput("");
      onToast?.(res.syncedCloud ? `☁️ Rejoint le groupe ${res.group.code} (Cloud)` : `⛪ Rejoint le groupe ${res.group.code}`);
    } finally {
      setBusy(false);
    }
  };

  const handleContribute = async (challengeId) => {
    if (!ensureCommunityMember()) return;
    if (!churchGroup || !churchGroup.code) {
      onToast?.("⛪ Crée ou rejoins d'abord un groupe d'Église pour contribuer aux défis collectifs.");
      return;
    }
    const now = Date.now();
    const last = lastContributeAtRef.current[challengeId] || 0;
    if (now - last < 15000) {
      onToast?.("⏳ Merci ! Attends quelques secondes avant d'enregistrer une nouvelle contribution.");
      return;
    }
    lastContributeAtRef.current[challengeId] = now;
    const updated = await contributeCollectiveChallenge(challengeId, 1);
    if (updated) {
      onGroupUpdated?.(updated);
      onToast?.("🙌 Contribution enregistrée pour le défi de ton groupe !");
    }
  };

  const baseEntries = [
    ...leaderboard
      .filter((u) => !uid || (u.uid || u.id) !== uid)
      .map((u) => ({
        name: u.nom || u.pseudo || "Pèlerin",
        xp: Number(u.xp ?? u.points) || 0,
        pearls: Number(u.pearls ?? u.perles) || 0,
        stages: Number(u.stagesValidees) || 0,
        memorized: Number(u.memorizedCount ?? u.stagesValidees) || 0,
        isMe: false
      })),
    ...(!isGuest
      ? [{
          name: `${pelerinName} (Toi)`,
          xp: Number(xp) || 0,
          pearls: Number(pearls) || 0,
          stages: Number(completedStagesCount) || 0,
          memorized: Number(memorizedCount) || 0,
          isMe: true
        }]
      : [])
  ];

  const displayedLeaderboard =
    lbMode === "group" && churchGroup?.members?.length
      ? [...churchGroup.members]
          .map((m) => ({
            name: `${m.name} (${m.role || "membre"})`,
            xp: Number(m.xp) || 0,
            metricLabel: `${Number(m.xp) || 0} XP`,
            isMe: uid ? m.uid === uid : m.name === pelerinName
          }))
          .sort((a, b) => b.xp - a.xp)
      : [...baseEntries]
          .map((e) => {
            const val =
              lbMode === "stages"
                ? e.stages
                : lbMode === "pearls"
                  ? e.pearls
                  : lbMode === "memo"
                    ? e.memorized
                    : e.xp;
            const unit =
              lbMode === "stages"
                ? "étape(s)"
                : lbMode === "pearls"
                  ? "perle(s)"
                  : lbMode === "memo"
                    ? "verset(s)"
                    : "XP";
            return { ...e, sortVal: val, metricLabel: `${val} ${unit}` };
          })
          .sort((a, b) => b.sortVal - a.sortVal)
          .slice(0, 10);

  return (
    <div style={{ display: "grid", gap: 16, marginBottom: 18 }}>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill">⛪ Communauté V2.0 (Cloud & Hors-Ligne)</span>
            <h3 style={{ margin: "6px 0 2px" }}>Groupes d'Église, Familles & Jeunes</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {churchGroup
                ? `Groupe actif : ${churchGroup.nom} (Code : ${churchGroup.code}) · ${(churchGroup.members || []).length || 1} membre(s)`
                : "Crée un groupe d'église ou rejoins celui de ta cellule avec un code à 6 caractères."}
            </p>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12, marginTop: 14 }}>
          <div className="callout" style={{ margin: 0 }}>
            <strong style={{ display: "block", marginBottom: 6 }}>Créer un groupe</strong>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input className="v2-text-input" value={groupNameInput} onChange={(e) => setGroupNameInput(e.target.value)} style={{ flex: 1, minWidth: "min(100%, 120px)" }} />
              <button className="btn primary small" disabled={busy} onClick={handleCreate}>
                {isGuest && guestPolicy?.enabled ? "🔒 Créer" : "Créer"}
              </button>
            </div>
          </div>

          <div className="callout" style={{ margin: 0 }}>
            <strong style={{ display: "block", marginBottom: 6 }}>Rejoindre par code (6 car.)</strong>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input
                className="v2-text-input"
                placeholder="Ex: EEAG26"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().slice(0, 6))}
                style={{ flex: 1, minWidth: "min(100%, 120px)" }}
              />
              <button className="btn secondary small" disabled={busy} onClick={handleJoin}>
                {isGuest && guestPolicy?.enabled ? "🔒 Rejoindre" : "Rejoindre"}
              </button>
            </div>
          </div>
        </div>

        {/* 4 Défis Collectifs */}
        <h4 style={{ margin: "16px 0 8px" }}>🤝 4 Défis Collectifs Bienveillants</h4>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 10 }}>
          {COLLECTIVE_CHALLENGES.map((ch) => {
            const count = Number(churchGroup?.challengeProgress?.[ch.id]) || 0;
            const pct = Math.min(100, Math.round((count / ch.objectif) * 100));
            return (
              <div key={ch.id} className="card" style={{ padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{ch.icone} {ch.titre}</strong>
                </div>
                <p className="muted" style={{ fontSize: 12, margin: "6px 0" }}>{count} / {ch.objectif} {ch.unite} ({pct}%)</p>
                <div style={{ height: 6, borderRadius: 99, background: "rgba(148,163,184,0.2)", overflow: "hidden", marginBottom: 8 }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: "#10b981" }} />
                </div>
                <button className="btn secondary small" disabled={!churchGroup} onClick={() => handleContribute(ch.id)}>
                  {churchGroup ? "+1 Contribution" : "Rejoins un groupe"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5 Classements */}
      <div className="card" style={{ padding: 16 }}>
        <h4 style={{ marginTop: 0 }}>📊 Classements Fraternels (5 vues)</h4>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {LEADERBOARD_MODES.map((m) => (
            <button key={m.id} className={`btn small ${lbMode === m.id ? "primary" : "secondary"}`} onClick={() => setLbMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <div style={{ display: "grid", gap: 6 }}>
          {displayedLeaderboard.map((row, idx) => (
            <div
              key={`${row.name}-${idx}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 10px",
                borderRadius: 10,
                background: row.isMe ? "rgba(16,185,129,0.14)" : "rgba(148,163,184,0.08)"
              }}
            >
              <span><strong>#{idx + 1}</strong> {row.name}</span>
              <span className="pill">{row.metricLabel}</span>
            </div>
          ))}
        </div>
        {isGuest && (
          <p className="muted" style={{ margin: "10px 0 0", fontSize: 12, textAlign: "center" }}>
            🔒 Connecte-toi gratuitement pour apparaître dans le classement officiel de la Fraternité.
          </p>
        )}
      </div>
    </div>
  );
}
