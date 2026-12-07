import React, { useState, useMemo, useEffect } from "react";
import {
  BEREAN_TEST_ITEMS,
  PROPHECY_FULFILLMENT_ITEMS,
  WHO_SAID_IT_ITEMS,
  FAITH_SHIELD_SCENARIOS
} from "../../data/bibleTruthGamesData.js";
import {
  BEREAN_VERDICTS,
  evaluateBereanAnswer,
  buildProphecyRound,
  evaluateProphecyChoice,
  buildWhoSaidRound,
  evaluateWhoSaidStep,
  buildFaithShieldRound,
  evaluateFaithShieldChoice
} from "../../services/truthGamesEngine.js";
import { speakFrench, stopSpeech, playSfx } from "../../services/audioSpeech.js";

/**
 * JEUX DE DISCERNEMENT & VIE PRATIQUE (1 à 4 du Pack Vérité) :
 * - berean   : L'Épreuve des Béréens (Actes 17:11)
 * - prophecy : Prophétie & Accomplissement (AT ↔ NT)
 * - whosaid  : Paroles de Vérité (Qui a dit cela & contexte ?)
 * - shield   : Le Bouclier de la Foi (« Il est écrit… »)
 */
export default function DiscernmentGamesView({
  activeGame,
  gameCheckpoints = {},
  onSaveGameCheckpoint = null,
  onReward,
  onAnchorVerse,
  onToast,
  onConsumeGuestRound
}) {
  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [activeGame]);
  // 1. L'Épreuve des Béréens (reprise persistante)
  const [berIdx, setBerIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.berean?.index) || 0) % BEREAN_TEST_ITEMS.length);
  const [berChosen, setBerChosen] = useState(null);
  const [berResult, setBerResult] = useState(null);
  const [berStreak, setBerStreak] = useState(0);
  const currentBerean = BEREAN_TEST_ITEMS[berIdx % BEREAN_TEST_ITEMS.length];

  // 2. Prophétie & Accomplissement (reprise persistante)
  const [prophIdx, setProphIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.prophecy?.index) || 0) % PROPHECY_FULFILLMENT_ITEMS.length);
  const [prophChosen, setProphChosen] = useState(null);
  const [prophResult, setProphResult] = useState(null);
  const prophRound = useMemo(() => buildProphecyRound(prophIdx, "v21"), [prophIdx]);

  // 3. Paroles de Vérité (reprise persistante)
  const [wsIdx, setWsIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.whosaid?.index) || 0) % WHO_SAID_IT_ITEMS.length);
  const [wsSpeaker, setWsSpeaker] = useState(null);
  const [wsContext, setWsContext] = useState(null);
  const [wsResult, setWsResult] = useState(null);
  const wsRound = useMemo(() => buildWhoSaidRound(wsIdx, "v21"), [wsIdx]);

  // 4. Le Bouclier de la Foi (reprise persistante)
  const [shIdx, setShIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.shield?.index) || 0) % FAITH_SHIELD_SCENARIOS.length);
  const [shChosen, setShChosen] = useState(null);
  const [shResult, setShResult] = useState(null);
  const shRound = useMemo(() => buildFaithShieldRound(shIdx, "v21"), [shIdx]);

  // Persistance automatique de l'avancement
  useEffect(() => {
    if (!onSaveGameCheckpoint) return;
    if (activeGame === "berean") {
      onSaveGameCheckpoint("berean", { index: berIdx, total: BEREAN_TEST_ITEMS.length });
    } else if (activeGame === "prophecy") {
      onSaveGameCheckpoint("prophecy", { index: prophIdx, total: PROPHECY_FULFILLMENT_ITEMS.length });
    } else if (activeGame === "whosaid") {
      onSaveGameCheckpoint("whosaid", { index: wsIdx, total: WHO_SAID_IT_ITEMS.length });
    } else if (activeGame === "shield") {
      onSaveGameCheckpoint("shield", { index: shIdx, total: FAITH_SHIELD_SCENARIOS.length });
    }
  }, [activeGame, berIdx, prophIdx, wsIdx, shIdx, onSaveGameCheckpoint]);

  /* ---------------- 1. L'ÉPREUVE DES BÉRÉENS ---------------- */
  if (activeGame === "berean") {
    const handleBereanPick = (verdictId) => {
      if (berResult) return;
      const res = evaluateBereanAnswer(currentBerean, verdictId);
      setBerChosen(verdictId);
      setBerResult(res);
      if (res.ok) {
        setBerStreak((s) => s + 1);
        playSfx("victory");
        onReward?.({ gameId: "berean", xp: res.xp, pearls: res.pearls, stars: res.stars });
      } else {
        setBerStreak(0);
        playSfx("error");
      }
    };

    const nextBerean = () => {
      stopSpeech();
      if (onConsumeGuestRound && !onConsumeGuestRound("berean")) return;
      setBerIdx((i) => (i + 1) % BEREAN_TEST_ITEMS.length);
      setBerChosen(null);
      setBerResult(null);
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">⚖️ Actes 17:11 · Sondez les Écritures</span>
            <h3 style={{ margin: "8px 0 4px" }}>Est-ce vraiment écrit dans la Bible ?</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Vérifie chaque citation comme les Béréens : authentique (LSG 1910), dicton humain ou verset déformé ?
            </p>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="badge">Défi {(berIdx % BEREAN_TEST_ITEMS.length) + 1}/{BEREAN_TEST_ITEMS.length}</span>
            {berStreak > 0 && <span className="badge" style={{ background: "#dcfce7", color: "#15803d" }}>🔥 Série : {berStreak}</span>}
          </div>
        </div>

        <div className="truth-quote-card">
          <p className="truth-quote-text">« {currentBerean.citation} »</p>
          <button
            type="button"
            className="btn secondary small"
            onClick={() => speakFrench(currentBerean.citation)}
          >
            🔊 Écouter la citation
          </button>
        </div>

        <div className="truth-verdict-grid">
          {BEREAN_VERDICTS.map((v) => {
            const isPicked = berChosen === v.id;
            const isExpected = berResult && currentBerean.verdict === v.id;
            return (
              <button
                key={v.id}
                type="button"
                className={`truth-verdict-btn ${isExpected ? "is-correct" : ""} ${isPicked && berResult && !berResult.ok ? "is-wrong" : ""}`}
                onClick={() => handleBereanPick(v.id)}
                disabled={Boolean(berResult)}
              >
                <strong>{v.label}</strong>
                <span>{v.desc}</span>
              </button>
            );
          })}
        </div>

        {berResult && (
          <div className={`callout truth-reveal-box ${berResult.ok ? "is-ok" : "is-info"}`}>
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
              {berResult.ok
                ? `✅ Excellent discernement de Béréen ! (+${berResult.xp} XP · +${berResult.pearls} 💎)`
                : `🔍 Verdict exact : ${BEREAN_VERDICTS.find((v) => v.id === currentBerean.verdict)?.label}`}
            </p>
            <div className="truth-scripture-strip">
              <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.85 }}>📖 Vérité biblique — {currentBerean.ref} (LSG 1910)</div>
              <p style={{ margin: "4px 0 0", fontStyle: "italic" }}>« {currentBerean.vraiVerset} »</p>
            </div>
            <p style={{ margin: "10px 0 12px", fontSize: 13.5 }}>{currentBerean.explication}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn secondary small"
                onClick={() => {
                  onAnchorVerse?.(currentBerean.ref, currentBerean.vraiVerset, "Épreuve des Béréens");
                  onToast?.("Verset ajouté dans ton Jardin de la Parole 🌱");
                }}
              >
                🌱 Retenir ce vrai verset
              </button>
              <button type="button" className="btn primary small" onClick={nextBerean}>
                Citation suivante →
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------- 2. PROPHÉTIE & ACCOMPLISSEMENT ---------------- */
  if (activeGame === "prophecy") {
    const handlePick = (optionId) => {
      if (prophResult) return;
      const res = evaluateProphecyChoice(prophRound, optionId);
      setProphChosen(optionId);
      setProphResult(res);
      if (res.ok) {
        playSfx("victory");
        onReward?.({ gameId: "prophecy", xp: res.xp, pearls: res.pearls, stars: res.stars });
      } else {
        playSfx("error");
      }
    };

    const nextProph = () => {
      stopSpeech();
      if (onConsumeGuestRound && !onConsumeGuestRound("prophecy")) return;
      setProphIdx((i) => (i + 1) % PROPHECY_FULFILLMENT_ITEMS.length);
      setProphChosen(null);
      setProphResult(null);
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">🔭 Ancien ↔ Nouveau Testament · {prophRound.theme}</span>
            <h3 style={{ margin: "8px 0 4px" }}>Relie la Prophétie à son Accomplissement</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Découvre l'unité parfaite des 66 livres de la Bible centrée sur Jésus-Christ.
            </p>
          </div>
          <span className="badge">Prophétie {(prophIdx % PROPHECY_FULFILLMENT_ITEMS.length) + 1}/{PROPHECY_FULFILLMENT_ITEMS.length}</span>
        </div>

        <div className="truth-quote-card is-prophecy">
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", opacity: 0.85, marginBottom: 6 }}>
            📜 Prophétie — {prophRound.atRef}
          </div>
          <p className="truth-quote-text" style={{ marginBottom: 0 }}>« {prophRound.atTexte} »</p>
        </div>

        <p style={{ fontWeight: 600, margin: "14px 0 8px", fontSize: 14 }}>
          Quel passage du Nouveau Testament accomplit cette parole ?
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          {prophRound.options.map((opt) => {
            const isPicked = prophChosen === opt.id;
            const showRight = prophResult && opt.isCorrect;
            const showWrong = prophResult && isPicked && !opt.isCorrect;
            return (
              <button
                key={opt.id}
                type="button"
                className={`option-btn truth-rich-option ${showRight ? "is-correct" : ""} ${showWrong ? "is-wrong" : ""}`}
                onClick={() => handlePick(opt.id)}
                disabled={Boolean(prophResult)}
              >
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>✨ {opt.ref}</div>
                <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>« {opt.texte} »</div>
              </button>
            );
          })}
        </div>

        {prophResult && (
          <div className="callout truth-reveal-box" style={{ marginTop: 14 }}>
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
              {prophResult.ok
                ? `✅ Parfait ! Tu as relié l'Écriture par l'Écriture (+${prophResult.xp} XP · +${prophResult.pearls} 💎)`
                : `📖 Accomplissement exact : ${prophRound.ntRef}`}
            </p>
            <p style={{ margin: "0 0 12px", fontSize: 13.5 }}>{prophRound.pont}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn secondary small"
                onClick={() => {
                  onAnchorVerse?.(prophRound.atRef, prophRound.atTexte, `Prophétie : ${prophRound.theme}`);
                  onToast?.("Prophétie ancrée dans ton Jardin 🌱");
                }}
              >
                🌱 Retenir la prophétie ({prophRound.atRef})
              </button>
              <button type="button" className="btn primary small" onClick={nextProph}>
                Prophétie suivante →
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------- 3. PAROLES DE VÉRITÉ (QUI A DIT CELA ?) ---------------- */
  if (activeGame === "whosaid") {
    const handleValidateWhoSaid = (chosenCtx) => {
      if (wsResult || !wsSpeaker) return;
      setWsContext(chosenCtx);
      const res = evaluateWhoSaidStep(wsRound, wsSpeaker, chosenCtx);
      setWsResult(res);
      if (res.ok) {
        playSfx("victory");
        onReward?.({ gameId: "whosaid", xp: res.xp, pearls: res.pearls, stars: res.stars });
      } else if (res.speakerOk) {
        playSfx("tap");
        onReward?.({ gameId: "whosaid", xp: res.xp, pearls: 0, stars: 1 });
      } else {
        playSfx("error");
      }
    };

    const nextWhoSaid = () => {
      stopSpeech();
      if (onConsumeGuestRound && !onConsumeGuestRound("whosaid")) return;
      setWsIdx((i) => (i + 1) % WHO_SAID_IT_ITEMS.length);
      setWsSpeaker(null);
      setWsContext(null);
      setWsResult(null);
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">💬 Discernement du Contexte</span>
            <h3 style={{ margin: "8px 0 4px" }}>Qui a prononcé cette parole ?</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Identifie l'auteur puis le contexte exact. Prends garde : certaines paroles rapportées viennent d'un adversaire !
            </p>
          </div>
          <span className="badge">Citation {(wsIdx % WHO_SAID_IT_ITEMS.length) + 1}/{WHO_SAID_IT_ITEMS.length}</span>
        </div>

        <div className="truth-quote-card">
          <p className="truth-quote-text">« {wsRound.citation} »</p>
          <button
            type="button"
            className="btn secondary small"
            onClick={() => speakFrench(wsRound.citation)}
          >
            🔊 Écouter la parole
          </button>
        </div>

        <p style={{ fontWeight: 700, fontSize: 14, margin: "12px 0 8px" }}>
          Étape 1 — Qui parle ici ?
        </p>
        <div className="truth-two-col-grid">
          {wsRound.shuffledSpeakers.map((spk) => {
            const selected = wsSpeaker === spk;
            const showRight = wsResult && spk === wsRound.auteur;
            const showWrong = wsResult && selected && spk !== wsRound.auteur;
            return (
              <button
                key={spk}
                type="button"
                className={`option-btn ${selected && !wsResult ? "is-selected" : ""} ${showRight ? "is-correct" : ""} ${showWrong ? "is-wrong" : ""}`}
                onClick={() => !wsResult && setWsSpeaker(spk)}
                disabled={Boolean(wsResult)}
              >
                {spk}
              </button>
            );
          })}
        </div>

        {wsSpeaker && (
          <div style={{ marginTop: 14 }}>
            <p style={{ fontWeight: 700, fontSize: 14, margin: "0 0 8px" }}>
              Étape 2 — Dans quel contexte biblique ?
            </p>
            <div style={{ display: "grid", gap: 8 }}>
              {wsRound.shuffledContexts.map((ctx) => {
                const selected = wsContext === ctx;
                const showRight = wsResult && ctx === wsRound.contexte;
                const showWrong = wsResult && selected && ctx !== wsRound.contexte;
                return (
                  <button
                    key={ctx}
                    type="button"
                    className={`option-btn truth-rich-option ${showRight ? "is-correct" : ""} ${showWrong ? "is-wrong" : ""}`}
                    onClick={() => handleValidateWhoSaid(ctx)}
                    disabled={Boolean(wsResult)}
                  >
                    {ctx}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {wsResult && (
          <div className="callout truth-reveal-box" style={{ marginTop: 14 }}>
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
              {wsResult.ok
                ? `✅ Bravo ! Auteur et contexte exacts (${wsRound.ref}) · +${wsResult.xp} XP · +${wsResult.pearls} 💎`
                : wsResult.speakerOk
                  ? `👍 Bon auteur (${wsRound.auteur} · ${wsRound.ref}) ! Lis le contexte exact ci-dessous (+10 XP).`
                  : `📖 Réponse : ${wsRound.auteur} (${wsRound.ref})`}
            </p>
            {wsRound.isAdversaryOrMistaken && wsRound.alerteDiscernement && (
              <div className="truth-warning-box">
                <strong>⚠️ Alerte de discernement :</strong> {wsRound.alerteDiscernement}
              </div>
            )}
            <p style={{ margin: "8px 0 12px", fontSize: 13.5 }}>{wsRound.contexte}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {!wsRound.isAdversaryOrMistaken && (
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => {
                    onAnchorVerse?.(wsRound.ref, wsRound.citation, wsRound.auteur);
                    onToast?.("Parole ajoutée dans ton Jardin 🌱");
                  }}
                >
                  🌱 Retenir ({wsRound.ref})
                </button>
              )}
              <button type="button" className="btn primary small" onClick={nextWhoSaid}>
                Parole suivante →
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------- 4. LE BOUCLIER DE LA FOI ---------------- */
  if (activeGame === "shield") {
    const handleShieldPick = (optId) => {
      if (shResult) return;
      const res = evaluateFaithShieldChoice(shRound, optId);
      setShChosen(optId);
      setShResult(res);
      if (res.ok) {
        playSfx("victory");
        onReward?.({ gameId: "shield", xp: res.xp, pearls: res.pearls, stars: res.stars });
      } else {
        playSfx("error");
      }
    };

    const nextShield = () => {
      stopSpeech();
      if (onConsumeGuestRound && !onConsumeGuestRound("shield")) return;
      setShIdx((i) => (i + 1) % FAITH_SHIELD_SCENARIOS.length);
      setShChosen(null);
      setShResult(null);
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">🛡️ Éphésiens 6:16-17 · « Il est écrit… »</span>
            <h3 style={{ margin: "8px 0 4px" }}>Répondre à la vie par la Parole</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Face à une épreuve concrète du quotidien, choisis la réponse biblique et l'épée de l'Esprit qui fortifient ta foi.
            </p>
          </div>
          <span className="badge">Situation {(shIdx % FAITH_SHIELD_SCENARIOS.length) + 1}/{FAITH_SHIELD_SCENARIOS.length}</span>
        </div>

        <div className="truth-quote-card is-shield">
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 }}>
            🎯 Épreuve : {shRound.domaine}
          </div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, fontWeight: 500 }}>{shRound.situation}</p>
        </div>

        <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
          {shRound.shuffledOptions.map((opt) => {
            const picked = shChosen === opt.id;
            const showRight = shResult && opt.isCorrect;
            const showWrong = shResult && picked && !opt.isCorrect;
            return (
              <button
                key={opt.id}
                type="button"
                className={`option-btn truth-rich-option ${showRight ? "is-correct" : ""} ${showWrong ? "is-wrong" : ""}`}
                onClick={() => handleShieldPick(opt.id)}
                disabled={Boolean(shResult)}
              >
                <div style={{ fontWeight: 600, fontSize: 14 }}>{opt.label}</div>
                {shResult && (
                  <div style={{ fontSize: 12, marginTop: 4, opacity: 0.85 }}>
                    {opt.ref} — {opt.verset}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {shResult && shResult.correctOption && (
          <div className="callout truth-reveal-box" style={{ marginTop: 14 }}>
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
              {shResult.ok
                ? `🛡️ Bouclier levé ! Tu as répondu par « Il est écrit » (+${shResult.xp} XP · +${shResult.pearls} 💎)`
                : "🔍 Voici l'arme spirituelle que Dieu nous donne pour cette épreuve :"}
            </p>
            <div className="truth-scripture-strip">
              <div style={{ fontSize: 12, fontWeight: 700 }}>📖 {shResult.correctOption.ref} (LSG 1910)</div>
              <p style={{ margin: "4px 0 0", fontStyle: "italic" }}>« {shResult.correctOption.verset} »</p>
            </div>
            <p style={{ margin: "10px 0 12px", fontSize: 13.5 }}>
              <strong>👣 Mise en pratique aujourd'hui :</strong> {shRound.application}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn secondary small"
                onClick={() => {
                  onAnchorVerse?.(shResult.correctOption.ref, shResult.correctOption.verset, `Bouclier : ${shRound.domaine}`);
                  onToast?.("Verset d'arme spirituelle ajouté dans ton Jardin 🌱");
                }}
              >
                🌱 Retenir ({shResult.correctOption.ref})
              </button>
              <button type="button" className="btn primary small" onClick={nextShield}>
                Situation suivante →
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}

