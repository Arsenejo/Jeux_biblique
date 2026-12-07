import React, { useEffect, useState } from "react";
import { PEDAGOGICAL_PROFILES } from "../../services/accessibilitySettings.js";
import { HONORARY_TITLES, getCurrentHonoraryTitle, getCollectionsStatus } from "../../services/gamificationEngine.js";
import {
  getAvailableFrenchVoices,
  subscribeVoicesChanged,
  playSpeech,
  stopSpeech
} from "../../services/audioSpeech.js";

export default function PedagogicalAndAccessibilityCard({
  pedagogicalProfile = "explorateur",
  onChangePedagogicalProfile,
  accessibilityPrefs,
  onUpdateAccessibility,
  xp = 0,
  stagesCount = 0,
  memorizedCount = 0,
  collectionStats = {},
  onOpenNotifications
}) {
  const titleInfo = getCurrentHonoraryTitle({ xp, stagesCount, memorizedCount });
  const collections = getCollectionsStatus(collectionStats);
  const [frenchVoices, setFrenchVoices] = useState(() => getAvailableFrenchVoices());
  const [testingVoice, setTestingVoice] = useState(false);

  useEffect(() => {
    setFrenchVoices(getAvailableFrenchVoices());
    const unsub = subscribeVoicesChanged((list) => setFrenchVoices(list));
    return () => {
      unsub();
      stopSpeech();
    };
  }, []);

  const currentRate = Number(accessibilityPrefs?.voiceRate ?? 0.92);
  const currentVoiceURI = accessibilityPrefs?.voiceURI || "";

  const handleTestVoice = () => {
    if (testingVoice) {
      stopSpeech();
      setTestingVoice(false);
      return;
    }
    const ok = playSpeech(
      "Ta parole est une lampe à mes pieds, et une lumière sur mon sentier. Psaume 119, verset 105.",
      () => setTestingVoice(true),
      () => setTestingVoice(false),
      { rate: currentRate, voiceURI: currentVoiceURI, force: true }
    );
    if (!ok) setTestingVoice(false);
  };

  return (
    <div style={{ display: "grid", gap: 16, marginTop: 16 }}>
      {/* Profils pédagogiques adaptatifs */}
      <div className="card" style={{ padding: 16 }}>
        <h3 style={{ marginTop: 0 }}>🎓 Parcours Pédagogique Adaptatif</h3>
        <p className="muted" style={{ fontSize: 13 }}>
          Adapte la longueur des textes, le nombre d'indices et le rythme sans jamais pénaliser l'apprentissage.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 185px), 1fr))", gap: 10 }}>
          {PEDAGOGICAL_PROFILES.map((prof) => {
            const active = pedagogicalProfile === prof.id;
            return (
              <button
                key={prof.id}
                className={`option-btn ${active ? "selected" : ""}`}
                style={{ textAlign: "left", padding: 12 }}
                onClick={() => onChangePedagogicalProfile?.(prof.id)}
              >
                <div style={{ fontWeight: 700 }}>{prof.icone} {prof.nom}</div>
                <div style={{ fontSize: 12, opacity: 0.8 }}>{prof.publicCible}</div>
                <div style={{ fontSize: 12, marginTop: 4 }}>{prof.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accessibilité & Multisensoriel */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h3 style={{ margin: 0 }}>♿ Accessibilité, Audio & Notifications</h3>
          <button className="btn secondary small" onClick={onOpenNotifications}>🔔 MES NOTIFICATIONS</button>
        </div>
        <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
          <label className="v2-setting-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <span>Taille du texte (toute l'application)</span>
            <select
              className="v2-select"
              value={accessibilityPrefs?.fontSize || "normal"}
              onChange={(e) => onUpdateAccessibility?.({ ...accessibilityPrefs, fontSize: e.target.value })}
            >
              <option value="normal">Standard</option>
              <option value="large">Grand (+12%)</option>
              <option value="xlarge">Très grand (+24%)</option>
            </select>
          </label>
          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
            <span>🔊 Effets sonores discrets &amp; lecture audio</span>
            <input
              type="checkbox"
              checked={accessibilityPrefs?.soundEnabled !== false}
              onChange={(e) => onUpdateAccessibility?.({ ...accessibilityPrefs, soundEnabled: e.target.checked })}
            />
          </label>

          {/* Réglages de la voix française et de la vitesse (accessibilité non-lecteurs) */}
          <div className="voice-settings-box">
            <div className="voice-settings-header">
              <strong>🎙️ Voix de lecture (Questions, Réponses &amp; Bible)</strong>
              <button
                type="button"
                className={`btn small ${testingVoice ? "primary" : "secondary"}`}
                onClick={handleTestVoice}
              >
                {testingVoice ? "⏹️ Arrêter le test" : "🔊 Tester la voix"}
              </button>
            </div>

            <label className="v2-setting-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span>Choix de la voix</span>
              <select
                className="v2-select"
                aria-label="Choisir la voix de lecture française"
                value={currentVoiceURI}
                onChange={(e) => onUpdateAccessibility?.({ ...accessibilityPrefs, voiceURI: e.target.value })}
                style={{ maxWidth: 260 }}
              >
                <option value="">✨ Voix française automatique (HD / Naturelle)</option>
                <option value="cloud-fr-hd">🌐 Voix HD française en ligne (Linux, Brave, Mobile)</option>
                {frenchVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>

            <label className="v2-setting-row" style={{ display: "grid", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                <span>Vitesse de lecture</span>
                <strong>
                  {currentRate.toFixed(2)}×{" "}
                  {currentRate <= 0.8 ? "(Très posée)" : currentRate <= 1.0 ? "(Naturelle)" : "(Rapide)"}
                </strong>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.35"
                step="0.05"
                aria-label="Vitesse de la voix"
                value={currentRate}
                onChange={(e) =>
                  onUpdateAccessibility?.({
                    ...accessibilityPrefs,
                    voiceRate: Number(e.target.value)
                  })
                }
              />
            </label>

            <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontSize: 13 }}>
              <span>🎧 Lire automatiquement chaque question et ses choix</span>
              <input
                type="checkbox"
                checked={Boolean(accessibilityPrefs?.autoReadQuestions)}
                onChange={(e) =>
                  onUpdateAccessibility?.({
                    ...accessibilityPrefs,
                    autoReadQuestions: e.target.checked
                  })
                }
              />
            </label>
          </div>

          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
            <span>📳 Vibrations légères (mobile)</span>
            <input
              type="checkbox"
              checked={accessibilityPrefs?.hapticEnabled !== false}
              onChange={(e) => onUpdateAccessibility?.({ ...accessibilityPrefs, hapticEnabled: e.target.checked })}
            />
          </label>
          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
            <span>🌿 Réduire les animations (confort visuel)</span>
            <input
              type="checkbox"
              checked={Boolean(accessibilityPrefs?.reducedMotion)}
              onChange={(e) => onUpdateAccessibility?.({ ...accessibilityPrefs, reducedMotion: e.target.checked })}
            />
          </label>
        </div>
      </div>

      {/* Titres honorifiques */}
      <div className="card" style={{ padding: 16 }}>
        <h3 style={{ marginTop: 0 }}>👑 Titres Honorifiques</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {HONORARY_TITLES.map((t) => {
            const reached = xp >= t.minXp && stagesCount >= t.minStages && memorizedCount >= t.minMemorized;
            const isCurrent = titleInfo.current.id === t.id;
            return (
              <span
                key={t.id}
                className="pill"
                style={{
                  opacity: reached ? 1 : 0.45,
                  border: isCurrent ? "2px solid #f59e0b" : undefined,
                  fontWeight: isCurrent ? 700 : 500
                }}
              >
                {t.icone} {t.nom}
              </span>
            );
          })}
        </div>
      </div>

      {/* 6 Collections débloquables */}
      <div className="card" style={{ padding: 16 }}>
        <h3 style={{ marginTop: 0 }}>🏺 Collections à Compléter</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 10 }}>
          {collections.map((c) => (
            <div key={c.id} className="card" style={{ padding: 12, borderColor: c.unlocked ? "#10b981" : undefined }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{c.icone} {c.nom}</strong>
                <span>{c.unlocked ? "✅" : `${c.current}/${c.target}`}</span>
              </div>
              <p className="muted" style={{ fontSize: 12, margin: "6px 0" }}>{c.objectif}</p>
              <div style={{ height: 6, borderRadius: 99, background: "rgba(148,163,184,0.2)", overflow: "hidden" }}>
                <div style={{ width: `${c.progressPct}%`, height: "100%", background: c.unlocked ? "#10b981" : "#3b82f6" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

