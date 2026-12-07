import React, { useState, useMemo, useEffect } from "react";
import {
  PARABLES_WORKSHOP_ITEMS,
  BIBLE_ATLAS_REGIONS,
  BIBLE_WORDSEARCH_GRIDS,
  CHURCH_TEAM_QUIZ_THEMES,
  DEFAULT_CHURCH_TEAMS
} from "../../data/bibleTruthGamesData.js";
import {
  buildParableRound,
  evaluateParableTruth,
  getAtlasRegion,
  evaluateAtlasPin,
  buildWordSearchGrid,
  checkWordGridSelection,
  createChurchTeamSession,
  awardChurchTeamPoints,
  getChurchTeamRanking
} from "../../services/truthGamesEngine.js";
import { speakFrench, stopSpeech, playSfx } from "../../services/audioSpeech.js";

/**
 * JEUX D'EXPLORATION, PARABOLES, GRILLES & SOIRÉE D'ÉGLISE (5 à 8 du Pack Vérité) :
 * - parables   : L'Atelier des Paraboles (symboles + vérité du Royaume)
 * - atlas      : L'Atlas du Pèlerin (3 cartes SVG bibliques interactives)
 * - wordgrid   : Grilles des Écritures (Mots mêlés 9x9 + versets LSG 1910)
 * - churchquiz : Mode Soirée d'Église / Culte Familial (2 à 4 équipes)
 */
export default function ExplorationChurchGamesView({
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
  /* ---------------- 5. L'ATELIER DES PARABOLES ---------------- */
  const [parIdx, setParIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.parables?.index) || 0) % PARABLES_WORKSHOP_ITEMS.length);
  const [parLeftSel, setParLeftSel] = useState(null);
  const [parMatchedIds, setParMatchedIds] = useState([]);
  const [parFeedback, setParFeedback] = useState("");
  const [parTruthResult, setParTruthResult] = useState(null);
  const [parTruthChosen, setParTruthChosen] = useState(null);
  const parableRound = useMemo(() => buildParableRound(parIdx, "v21"), [parIdx]);

  const selectParable = (idx) => {
    stopSpeech();
    if (idx !== parIdx && onConsumeGuestRound && !onConsumeGuestRound("parables")) return;
    setParIdx(idx);
    setParLeftSel(null);
    setParMatchedIds([]);
    setParFeedback("");
    setParTruthResult(null);
    setParTruthChosen(null);
  };

  /* ---------------- 6. L'ATLAS DU PÈLERIN ---------------- */
  const [atlasRegionIdx, setAtlasRegionIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.atlas?.index) || 0) % BIBLE_ATLAS_REGIONS.length);
  const [atlasTargetIdx, setAtlasTargetIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.atlas?.stepIndex) || 0));
  const [atlasSolvedIds, setAtlasSolvedIds] = useState([]);
  const [atlasFeedback, setAtlasFeedback] = useState(null);
  const atlasRegion = useMemo(() => getAtlasRegion(atlasRegionIdx), [atlasRegionIdx]);
  const atlasTarget = atlasRegion.locations[atlasTargetIdx % atlasRegion.locations.length];

  const selectAtlasRegion = (idx) => {
    stopSpeech();
    if (idx !== atlasRegionIdx && onConsumeGuestRound && !onConsumeGuestRound("atlas")) return;
    setAtlasRegionIdx(idx);
    setAtlasTargetIdx(0);
    setAtlasSolvedIds([]);
    setAtlasFeedback(null);
  };

  /* ---------------- 7. GRILLES DES ÉCRITURES (MOTS MÊLÉS) ---------------- */
  const [wgIdx, setWgIdx] = useState(() => Math.max(0, Number(gameCheckpoints?.wordgrid?.index) || 0) % BIBLE_WORDSEARCH_GRIDS.length);
  const [wgStartCell, setWgStartCell] = useState(null);
  const [wgFoundWords, setWgFoundWords] = useState([]);
  const [wgFoundCells, setWgFoundCells] = useState([]);
  const [wgHintCell, setWgHintCell] = useState(null);
  const [wgFeedback, setWgFeedback] = useState("");
  const wordGrid = useMemo(() => buildWordSearchGrid(wgIdx), [wgIdx]);

  const selectWordGrid = (idx) => {
    stopSpeech();
    if (idx !== wgIdx && onConsumeGuestRound && !onConsumeGuestRound("wordgrid")) return;
    setWgIdx(idx);
    setWgStartCell(null);
    setWgFoundWords([]);
    setWgFoundCells([]);
    setWgHintCell(null);
    setWgFeedback("");
  };

  // Persistance automatique de l'avancement des jeux d'exploration
  useEffect(() => {
    if (!onSaveGameCheckpoint) return;
    if (activeGame === "parables") {
      onSaveGameCheckpoint("parables", { index: parIdx, total: PARABLES_WORKSHOP_ITEMS.length });
    } else if (activeGame === "atlas") {
      onSaveGameCheckpoint("atlas", { index: atlasRegionIdx, total: BIBLE_ATLAS_REGIONS.length, stepIndex: atlasTargetIdx });
    } else if (activeGame === "wordgrid") {
      onSaveGameCheckpoint("wordgrid", { index: wgIdx, total: BIBLE_WORDSEARCH_GRIDS.length });
    }
  }, [activeGame, parIdx, atlasRegionIdx, atlasTargetIdx, wgIdx, onSaveGameCheckpoint]);

  /* ---------------- 8. SOIRÉE D'ÉGLISE / CULTE FAMILIAL ---------------- */
  const [teamCount, setTeamCount] = useState(2);
  const [teamNames, setTeamNames] = useState(() => DEFAULT_CHURCH_TEAMS.map((t) => t.name));
  const [quizTheme, setQuizTheme] = useState("all");
  const [quizRounds, setQuizRounds] = useState(8);
  const [quizTimer, setQuizTimer] = useState(20);
  const [quizSession, setQuizSession] = useState(null);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [quizTimeLeft, setQuizTimeLeft] = useState(0);
  const [quizTimerRunning, setQuizTimerRunning] = useState(false);

  useEffect(() => {
    if (activeGame !== "churchquiz" || !quizTimerRunning || !quizSession || quizSession.finished) return undefined;
    const id = setInterval(() => {
      setQuizTimeLeft((t) => {
        if (t <= 1) {
          setQuizTimerRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeGame, quizTimerRunning, quizSession]);

  /* ==================== RENDU 5 : L'ATELIER DES PARABOLES ==================== */
  if (activeGame === "parables") {
    const allSymbolsMatched = parMatchedIds.length === parableRound.pairs.length;

    const handleRightClick = (rightItem) => {
      if (!parLeftSel || parMatchedIds.includes(rightItem.id)) return;
      if (parLeftSel === rightItem.id) {
        const next = [...parMatchedIds, rightItem.id];
        setParMatchedIds(next);
        setParLeftSel(null);
        playSfx("tap");
        setParFeedback(
          next.length === parableRound.pairs.length
            ? "✨ Tous les symboles sont décodés ! Réponds maintenant à la question du Royaume ci-dessous."
            : "✅ Bonne correspondance biblique !"
        );
      } else {
        playSfx("error");
        setParFeedback("❌ Ce symbole a un autre sens dans la parabole, essaie encore.");
        setParLeftSel(null);
      }
    };

    const handleKingdomAnswer = (optIdx) => {
      if (parTruthResult) return;
      const res = evaluateParableTruth(parableRound, optIdx);
      setParTruthChosen(optIdx);
      setParTruthResult(res);
      if (res.ok) {
        playSfx("victory");
        onReward?.({ gameId: "parables", xp: res.xp, pearls: res.pearls, stars: res.stars });
      } else {
        playSfx("error");
      }
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">🌾 Les Secrets du Royaume · {parableRound.ref}</span>
            <h3 style={{ margin: "8px 0 4px" }}>{parableRound.titre}</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Étape 1 : relie chaque symbole à sa signification biblique. Étape 2 : dégage la vérité du Royaume enseignée par Jésus.
            </p>
          </div>
          <span className="badge">{parMatchedIds.length}/{parableRound.pairs.length} symboles</span>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {PARABLES_WORKSHOP_ITEMS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              className={`btn small ${parIdx === idx ? "primary" : "secondary"}`}
              onClick={() => selectParable(idx)}
            >
              {p.titre.replace("La Parabole du ", "").replace("La Parabole des ", "")}
            </button>
          ))}
        </div>

        <div className="truth-parable-columns">
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>1. Choisis un symbole</div>
            {parableRound.leftSymbols.map((s) => {
              const matched = parMatchedIds.includes(s.id);
              const selected = parLeftSel === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`option-btn ${selected ? "is-selected" : ""} ${matched ? "is-correct" : ""}`}
                  disabled={matched}
                  onClick={() => setParLeftSel(s.id)}
                >
                  {matched ? "✅ " : ""}{s.symbole}
                </button>
              );
            })}
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>2. Associe son sens spirituel</div>
            {parableRound.rightMeanings.map((m) => {
              const matched = parMatchedIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`option-btn truth-rich-option ${matched ? "is-correct" : ""}`}
                  disabled={matched || !parLeftSel}
                  onClick={() => handleRightClick(m)}
                >
                  {m.sens}
                </button>
              );
            })}
          </div>
        </div>

        {parFeedback && <p style={{ margin: "10px 0", fontSize: 13.5, fontWeight: 600 }}>{parFeedback}</p>}

        {allSymbolsMatched && (
          <div className="callout truth-reveal-box" style={{ marginTop: 14 }}>
            <h4 style={{ margin: "0 0 8px" }}>👑 Question du Royaume</h4>
            <p style={{ margin: "0 0 10px", fontWeight: 600 }}>{parableRound.questionRoyaume}</p>
            <div style={{ display: "grid", gap: 8 }}>
              {parableRound.optionsRoyaume.map((opt, idx) => {
                const showRight = parTruthResult && idx === parableRound.correctRoyaumeIndex;
                const showWrong = parTruthResult && parTruthChosen === idx && idx !== parableRound.correctRoyaumeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`option-btn truth-rich-option ${showRight ? "is-correct" : ""} ${showWrong ? "is-wrong" : ""}`}
                    onClick={() => handleKingdomAnswer(idx)}
                    disabled={Boolean(parTruthResult)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {parTruthResult && (
              <div style={{ marginTop: 12 }}>
                <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
                  {parTruthResult.ok
                    ? `🏆 Parabole maîtrisée ! (+${parTruthResult.xp} XP · +${parTruthResult.pearls} 💎)`
                    : "📖 Relis l'enseignement clé de Jésus ci-dessous :"}
                </p>
                <div className="truth-scripture-strip">
                  <div style={{ fontSize: 12, fontWeight: 700 }}>📖 {parableRound.ref} (LSG 1910)</div>
                  <p style={{ margin: "4px 0 0", fontStyle: "italic" }}>« {parableRound.versetCle} »</p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => {
                      onAnchorVerse?.(parableRound.ref, parableRound.versetCle, parableRound.titre);
                      onToast?.("Verset clé de la parabole ajouté dans ton Jardin 🌱");
                    }}
                  >
                    🌱 Retenir ce verset
                  </button>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={() => selectParable((parIdx + 1) % PARABLES_WORKSHOP_ITEMS.length)}
                  >
                    Parabole suivante →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ==================== RENDU 6 : L'ATLAS DU PÈLERIN ==================== */
  if (activeGame === "atlas") {
    const regionCompleted = atlasSolvedIds.length === atlasRegion.locations.length;

    const handlePinClick = (locId) => {
      if (regionCompleted || atlasFeedback?.ok || atlasSolvedIds.includes(locId)) return;
      const res = evaluateAtlasPin(atlasRegion, atlasTarget.id, locId);
      setAtlasFeedback(res);
      if (res.ok) {
        playSfx("victory");
        const nextSolved = atlasSolvedIds.includes(locId) ? atlasSolvedIds : [...atlasSolvedIds, locId];
        setAtlasSolvedIds(nextSolved);
        onReward?.({ gameId: "atlas", xp: res.xp, pearls: res.pearls, stars: res.stars });
      } else {
        playSfx("error");
      }
    };

    const nextAtlasStep = () => {
      const nextIdx = (atlasTargetIdx + 1) % atlasRegion.locations.length;
      setAtlasTargetIdx(nextIdx);
      setAtlasFeedback(null);
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">🗺️ Géographie Biblique Interactive</span>
            <h3 style={{ margin: "8px 0 4px" }}>{atlasRegion.titre}</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>{atlasRegion.sousTitre}</p>
          </div>
          <span className="badge">📍 {atlasSolvedIds.length}/{atlasRegion.locations.length} lieux</span>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {BIBLE_ATLAS_REGIONS.map((reg, idx) => (
            <button
              key={reg.id}
              type="button"
              className={`btn small ${atlasRegionIdx === idx ? "primary" : "secondary"}`}
              onClick={() => selectAtlasRegion(idx)}
            >
              🗺️ {reg.titre}
            </button>
          ))}
        </div>

        <div className="truth-quote-card" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.85, marginBottom: 4 }}>
            🧭 Repère ce lieu biblique sur la carte :
          </div>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{atlasTarget.indice}</p>
        </div>

        {/* Carte SVG parchemin responsive + marqueurs HTML accessibles positionnés en % */}
        <div className="atlas-map-stage" role="region" aria-label={`Carte interactive : ${atlasRegion.titre}`}>
          <svg viewBox="0 0 600 360" className="atlas-map-svg" aria-hidden="true">
            <defs>
              <linearGradient id={`sea-${atlasRegion.id}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={atlasRegion.palette.mer} stopOpacity="0.26" />
                <stop offset="100%" stopColor={atlasRegion.palette.mer} stopOpacity="0.10" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width="600" height="360" fill={`url(#sea-${atlasRegion.id})`} />
            {/* Silhouette géographique stylisée selon la région */}
            {atlasRegion.id === "atlas-at" && (
              <>
                <path d="M 40,200 L 180,210 L 240,340 L 580,340 L 580,20 L 290,20 L 250,140 L 150,240 Z" fill={atlasRegion.palette.terre} stroke={atlasRegion.palette.relief} strokeWidth="2.5" strokeOpacity="0.6" />
                <path d="M 380,40 Q 410,150 400,260" fill="none" stroke="#0284c7" strokeWidth="4" strokeDasharray="6 4" opacity="0.65" />
                <text x="85" y="120" fontSize="13" fill="#0369a1" fontWeight="600" opacity="0.75">Mer Méditerranée</text>
                <text x="415" y="135" fontSize="11" fill="#0369a1" fontWeight="600" opacity="0.75">Jourdain</text>
              </>
            )}
            {atlasRegion.id === "atlas-jesus" && (
              <>
                <path d="M 190,15 L 570,15 L 570,345 L 140,345 L 175,210 L 210,120 Z" fill={atlasRegion.palette.terre} stroke={atlasRegion.palette.relief} strokeWidth="2.5" strokeOpacity="0.6" />
                <ellipse cx="430" cy="110" rx="26" ry="38" fill="#38bdf8" fillOpacity="0.45" stroke="#0284c7" strokeWidth="2" />
                <path d="M 430,148 Q 422,225 432,300" fill="none" stroke="#0284c7" strokeWidth="4" opacity="0.65" />
                <text x="38" y="160" fontSize="13" fill="#0369a1" fontWeight="600" opacity="0.75">Méditerranée</text>
              </>
            )}
            {atlasRegion.id === "atlas-actes" && (
              <>
                <path d="M 30,25 L 280,25 L 230,210 L 110,240 L 30,170 Z" fill={atlasRegion.palette.terre} stroke={atlasRegion.palette.relief} strokeWidth="2" strokeOpacity="0.55" />
                <path d="M 320,30 L 575,30 L 575,340 L 420,340 L 390,220 L 315,150 Z" fill={atlasRegion.palette.terre} stroke={atlasRegion.palette.relief} strokeWidth="2" strokeOpacity="0.55" />
                <path d="M 470,195 Q 350,150 205,80 Q 170,170 125,205" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeDasharray="6 5" opacity="0.7" />
                <text x="240" y="305" fontSize="13" fill="#1d4ed8" fontWeight="600" opacity="0.7">Mer Méditerranée &amp; Mer Égée</text>
              </>
            )}
            {/* Rose des vents discrète */}
            <g transform="translate(552, 42)" opacity="0.6">
              <circle r="18" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <text x="0" y="-6" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">N</text>
              <text x="0" y="13" textAnchor="middle" fontSize="9" fill="currentColor">S</text>
            </g>
          </svg>

          {atlasRegion.locations.map((loc) => {
            const solved = atlasSolvedIds.includes(loc.id);
            const isWrongClick = atlasFeedback && !atlasFeedback.ok && atlasFeedback.clicked?.id === loc.id;
            const isJustFound = atlasFeedback && atlasFeedback.ok && atlasFeedback.target?.id === loc.id;
            return (
              <button
                key={loc.id}
                type="button"
                className={`atlas-pin-btn ${solved ? "is-solved" : ""} ${isJustFound ? "is-active" : ""} ${isWrongClick ? "is-wrong" : ""}`}
                style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
                aria-label={`${loc.nom}${solved ? " — lieu trouvé" : ""}`}
                disabled={regionCompleted || Boolean(atlasFeedback?.ok) || solved}
                onClick={() => handlePinClick(loc.id)}
              >
                <span className="atlas-pin-dot">{solved ? "✓" : "📍"}</span>
                <span className="atlas-pin-label">{loc.nom}</span>
              </button>
            );
          })}
        </div>

        {atlasFeedback && (
          <div className="callout truth-reveal-box" style={{ marginTop: 12 }}>
            {atlasFeedback.ok ? (
              <>
                <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
                  ✅ Exact ! {atlasTarget.nom} ({atlasTarget.ref}) · +{atlasFeedback.xp} XP · +{atlasFeedback.pearls} 💎
                </p>
                <div className="truth-scripture-strip">
                  <p style={{ margin: 0, fontStyle: "italic" }}>« {atlasTarget.verset} »</p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => {
                      onAnchorVerse?.(atlasTarget.ref, atlasTarget.verset, `Atlas : ${atlasTarget.nom}`);
                      onToast?.("Verset géographique ajouté dans ton Jardin 🌱");
                    }}
                  >
                    🌱 Retenir ({atlasTarget.ref})
                  </button>
                  {!regionCompleted ? (
                    <button type="button" className="btn primary small" onClick={nextAtlasStep}>
                      Lieu suivant →
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn primary small"
                      onClick={() => selectAtlasRegion((atlasRegionIdx + 1) % BIBLE_ATLAS_REGIONS.length)}
                    >
                      🏆 Carte complétée ! Carte suivante →
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p style={{ margin: 0, fontWeight: 600 }}>
                ❌ Ce n'est pas {atlasFeedback.clicked?.nom}. Relis bien l'indice et repère un autre lieu sur la carte !
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ==================== RENDU 7 : GRILLES DES ÉCRITURES (MOTS MÊLÉS) ==================== */
  if (activeGame === "wordgrid") {
    const foundCellSet = new Set(wgFoundCells.map((c) => `${c.r}-${c.c}`));
    const gridFinished = wgFoundWords.length === wordGrid.words.length;

    const handleCellTap = (r, c) => {
      if (gridFinished) return;
      setWgHintCell(null);
      if (!wgStartCell) {
        setWgStartCell({ r, c });
        setWgFeedback("Sélectionne maintenant la dernière lettre du mot (sur la même ligne ou la même colonne).");
        playSfx("tap");
        return;
      }
      if (wgStartCell.r === r && wgStartCell.c === c) {
        setWgStartCell(null);
        setWgFeedback("");
        return;
      }

      const res = checkWordGridSelection(wordGrid, wgStartCell, { r, c }, wgFoundWords);
      setWgStartCell(null);
      if (res.matched) {
        const nextWords = [...wgFoundWords, res.word];
        const nextCells = [...wgFoundCells, ...res.cells];
        setWgFoundWords(nextWords);
        setWgFoundCells(nextCells);
        if (nextWords.length === wordGrid.words.length) {
          playSfx("victory");
          setWgFeedback(`🏆 Bravo ! Tous les mots de « ${wordGrid.titre} » sont trouvés ! (+40 XP · +2 💎)`);
          onReward?.({ gameId: "wordgrid", xp: 40, pearls: 2, stars: 3 });
        } else {
          playSfx("tap");
          setWgFeedback(`✅ Mot trouvé : ${res.entry.label} (${res.entry.ref}) !`);
          onReward?.({ gameId: "wordgrid", xp: 10, pearls: 0, stars: 1 });
        }
      } else {
        playSfx("error");
        setWgFeedback("❌ Aucun mot biblique restant entre ces deux cases. Touche la 1re puis la dernière lettre d'un mot.");
      }
    };

    const showHint = () => {
      const remaining = wordGrid.words.find((w) => !wgFoundWords.includes(w.word));
      if (!remaining) return;
      const placement = wordGrid.placements.find((p) => p.word === remaining.word);
      if (placement?.cells?.[0]) {
        setWgHintCell(placement.cells[0]);
        setWgFeedback(`💡 Indice : le mot « ${remaining.label} » commence à la case illuminée !`);
      }
    };

    return (
      <div className="truth-game-wrap">
        <div className="truth-game-header">
          <div>
            <span className="pill">🧩 Mots Mêlés Bibliques · {wordGrid.ref}</span>
            <h3 style={{ margin: "8px 0 4px" }}>{wordGrid.titre}</h3>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Touche la <strong>première lettre</strong> puis la <strong>dernière lettre</strong> de chaque mot (horizontal ou vertical).
            </p>
          </div>
          <span className="badge">{wgFoundWords.length}/{wordGrid.words.length} mots</span>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {BIBLE_WORDSEARCH_GRIDS.map((g, idx) => (
            <button
              key={g.id}
              type="button"
              className={`btn small ${wgIdx === idx ? "primary" : "secondary"}`}
              onClick={() => selectWordGrid(idx)}
            >
              {g.titre}
            </button>
          ))}
        </div>

        <div className="wordgrid-layout">
          <div>
            <div
              className="wordgrid-board"
              style={{ gridTemplateColumns: `repeat(${wordGrid.size}, minmax(0, 1fr))` }}
              role="group"
              aria-label={`Grille biblique ${wordGrid.titre}`}
            >
              {wordGrid.board.map((row, r) =>
                row.map((letter, c) => {
                  const key = `${r}-${c}`;
                  const isStart = wgStartCell && wgStartCell.r === r && wgStartCell.c === c;
                  const isFound = foundCellSet.has(key);
                  const isHint = wgHintCell && wgHintCell.r === r && wgHintCell.c === c;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`wordgrid-cell ${isStart ? "is-start" : ""} ${isFound ? "is-found" : ""} ${isHint ? "is-hint" : ""}`}
                      aria-pressed={Boolean(isStart)}
                      onClick={() => handleCellTap(r, c)}
                      aria-label={`Ligne ${r + 1} colonne ${c + 1} lettre ${letter}`}
                    >
                      {letter}
                    </button>
                  );
                })
              )}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn secondary small" onClick={showHint} disabled={gridFinished}>
                💡 Indice (1re lettre)
              </button>
              {wgStartCell && (
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => {
                    setWgStartCell(null);
                    setWgFeedback("");
                  }}
                >
                  Annuler la sélection
                </button>
              )}
            </div>
            {wgFeedback && <p style={{ margin: "10px 0 0", fontSize: 13.5, fontWeight: 600 }}>{wgFeedback}</p>}
          </div>

          <div className="wordgrid-clues">
            <h4 style={{ margin: "0 0 8px", fontSize: 14 }}>📖 Indices bibliques (LSG 1910)</h4>
            <div style={{ display: "grid", gap: 8 }}>
              {wordGrid.words.map((w) => {
                const found = wgFoundWords.includes(w.word);
                return (
                  <div key={w.word} className={`wordgrid-clue-item ${found ? "is-found" : ""}`}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <strong>{found ? `✅ ${w.label}` : `🔎 ${w.word.length} lettres`}</strong>
                      <span style={{ fontSize: 11.5, opacity: 0.78 }}>{w.ref}</span>
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 3 }}>
                      {found ? w.indice.replace(/______/g, w.label) : w.indice}
                    </div>
                  </div>
                );
              })}
            </div>

            {gridFinished && (
              <div className="callout truth-reveal-box" style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>📖 Verset thème — {wordGrid.ref}</div>
                <p style={{ margin: "4px 0 10px", fontStyle: "italic", fontSize: 13 }}>« {wordGrid.versetTheme} »</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => {
                      onAnchorVerse?.(wordGrid.ref, wordGrid.versetTheme, wordGrid.titre);
                      onToast?.("Verset thème ajouté dans ton Jardin 🌱");
                    }}
                  >
                    🌱 Retenir
                  </button>
                  <button
                    type="button"
                    className="btn primary small"
                    onClick={() => selectWordGrid((wgIdx + 1) % BIBLE_WORDSEARCH_GRIDS.length)}
                  >
                    Grille suivante →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== RENDU 8 : SOIRÉE D'ÉGLISE / CULTE FAMILIAL ==================== */
  if (activeGame === "churchquiz") {
    const startChurchQuiz = () => {
      stopSpeech();
      if (quizSession && onConsumeGuestRound && !onConsumeGuestRound("churchquiz")) return;
      const activeTeams = DEFAULT_CHURCH_TEAMS.slice(0, teamCount).map((t, i) => ({
        ...t,
        name: teamNames[i] || t.name
      }));
      const session = createChurchTeamSession({
        teams: activeTeams,
        themeId: quizTheme,
        roundCount: quizRounds,
        timerSeconds: quizTimer
      });
      setQuizSession(session);
      setQuizRevealed(false);
      setQuizTimeLeft(session.timerSeconds);
      setQuizTimerRunning(session.timerSeconds > 0);
      playSfx("tap");
    };

    const handleAwardTeams = (winningIds) => {
      if (!quizSession) return;
      stopSpeech();
      const updated = awardChurchTeamPoints(quizSession, winningIds, 10);
      setQuizSession(updated);
      setQuizRevealed(false);
      setQuizTimeLeft(updated.timerSeconds);
      setQuizTimerRunning(!updated.finished && updated.timerSeconds > 0);
      if (updated.finished) {
        playSfx("victory");
        onReward?.({ gameId: "churchquiz", xp: 40, pearls: 2, stars: 3 });
      } else {
        playSfx("tap");
      }
    };

    if (!quizSession) {
      return (
        <div className="truth-game-wrap">
          <div className="truth-game-header">
            <div>
              <span className="pill">🔥 Mode Animateur · Église, Jeunesse &amp; Famille</span>
              <h3 style={{ margin: "8px 0 4px" }}>Soirée d'Église — Le Grand Quiz en Équipes</h3>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                Idéal sur un téléphone, une tablette ou un vidéoprojecteur : animez 2 à 4 équipes autour de la Parole (LSG 1910).
              </p>
            </div>
          </div>

          <div className="church-setup-grid">
            <div className="callout">
              <h4 style={{ marginTop: 0 }}>1. Équipes ({teamCount})</h4>
              <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`btn small ${teamCount === n ? "primary" : "secondary"}`}
                    onClick={() => setTeamCount(n)}
                  >
                    {n} équipes
                  </button>
                ))}
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {DEFAULT_CHURCH_TEAMS.slice(0, teamCount).map((t, i) => (
                  <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 18 }}>{t.emoji}</span>
                    <input
                      type="text"
                      className="v2-text-input"
                      aria-label={`Nom de l'équipe ${i + 1}`}
                      value={teamNames[i]}
                      maxLength={26}
                      onChange={(e) => {
                        const copy = [...teamNames];
                        copy[i] = e.target.value;
                        setTeamNames(copy);
                      }}
                      placeholder={t.name}
                      style={{ flex: 1 }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="callout">
              <h4 style={{ marginTop: 0 }}>2. Thème &amp; Format</h4>
              <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
                {CHURCH_TEAM_QUIZ_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    aria-pressed={quizTheme === th.id}
                    className={`option-btn truth-rich-option ${quizTheme === th.id ? "is-selected" : ""}`}
                    onClick={() => setQuizTheme(th.id)}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{th.label}</div>
                    <div style={{ fontSize: 12, opacity: 0.8 }}>{th.description}</div>
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Manches :{" "}
                  <select className="v2-select" value={quizRounds} onChange={(e) => setQuizRounds(Number(e.target.value))} style={{ width: "auto", marginLeft: 4 }}>
                    <option value={5}>5 questions</option>
                    <option value={8}>8 questions</option>
                    <option value={12}>12 questions</option>
                    <option value={15}>15 questions</option>
                  </select>
                </label>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Chrono :{" "}
                  <select className="v2-select" value={quizTimer} onChange={(e) => setQuizTimer(Number(e.target.value))} style={{ width: "auto", marginLeft: 4 }}>
                    <option value={0}>Sans chrono</option>
                    <option value={15}>15 sec</option>
                    <option value={20}>20 sec</option>
                    <option value={30}>30 sec</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          <button type="button" className="btn primary" style={{ marginTop: 14, width: "100%" }} onClick={startChurchQuiz}>
            🚀 Lancer la Soirée Quiz Biblique ({teamCount} équipes · {quizRounds} manches)
          </button>
        </div>
      );
    }

    if (quizSession.finished) {
      const ranking = getChurchTeamRanking(quizSession);
      return (
        <div className="truth-game-wrap" style={{ textAlign: "center" }}>
          <span className="pill">🏆 Podium Fraternel</span>
          <h3 style={{ margin: "10px 0 6px", fontSize: 22 }}>Fin de la Soirée dans la Parole !</h3>
          <p className="muted" style={{ margin: "0 0 16px" }}>
            « Voici, oh ! qu'il est agréable, qu'il est doux pour des frères de demeurer ensemble ! » (Psaume 133:1)
          </p>

          <div className="church-podium-list">
            {ranking.map((team, idx) => (
              <div key={team.id} className="church-podium-row" style={{ borderLeft: `5px solid ${team.color}` }}>
                <span style={{ fontSize: 20 }}>{idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : "🌿"}</span>
                <strong style={{ flex: 1, textAlign: "left" }}>{team.emoji} {team.name}</strong>
                <span className="badge" style={{ fontSize: 14 }}>{team.score} pts</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 16 }}>
            <button type="button" className="btn primary" onClick={startChurchQuiz}>
              🔄 Rejouer avec de nouvelles questions
            </button>
            <button type="button" className="btn secondary" onClick={() => setQuizSession(null)}>
              ⚙️ Modifier les équipes / thèmes
            </button>
          </div>
        </div>
      );
    }

    const currentQ = quizSession.questions[quizSession.currentIndex];
    return (
      <div className="truth-game-wrap">
        <div className="church-scoreboard-strip">
          {quizSession.teams.map((t) => (
            <div key={t.id} className="church-score-pill" style={{ borderTop: `4px solid ${t.color}` }}>
              <span>{t.emoji} {t.name}</span>
              <strong>{t.score} pts</strong>
            </div>
          ))}
        </div>

        <div className="truth-game-header" style={{ marginTop: 12 }}>
          <span className="pill">{currentQ.badge}</span>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className="badge">Manche {quizSession.currentIndex + 1}/{quizSession.questions.length}</span>
            {quizSession.timerSeconds > 0 && (
              <button
                type="button"
                className="btn secondary small"
                disabled={quizTimeLeft === 0}
                onClick={() => setQuizTimerRunning((r) => !r)}
              >
                {quizTimeLeft === 0 ? "⏰ Temps écoulé" : `⏱️ ${quizTimeLeft}s (${quizTimerRunning ? "Pause" : "Reprendre"})`}
              </button>
            )}
            <button type="button" className="btn secondary small" onClick={() => setQuizSession(null)}>
              Quitter
            </button>
          </div>
        </div>

        <div className="truth-quote-card church-projector-card">
          <p className="truth-quote-text" style={{ fontSize: 19 }}>{currentQ.question}</p>
        </div>

        {!quizRevealed ? (
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setQuizRevealed(true);
                setQuizTimerRunning(false);
                playSfx("tap");
              }}
            >
              👁️ Révéler la réponse &amp; le verset LSG 1910
            </button>
          </div>
        ) : (
          <div className="callout truth-reveal-box" style={{ marginTop: 14 }}>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>✅ {currentQ.reponse}</div>
            <div className="truth-scripture-strip">
              <div style={{ fontSize: 12, fontWeight: 700 }}>📖 {currentQ.ref} (Louis Segond 1910)</div>
              <p style={{ margin: "4px 0 0", fontStyle: "italic", fontSize: 15 }}>« {currentQ.verset} »</p>
            </div>
            <p style={{ margin: "10px 0 12px", fontSize: 13.5 }}>{currentQ.explication}</p>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              <button
                type="button"
                className="btn secondary small"
                onClick={() => speakFrench(`${currentQ.ref}. ${currentQ.verset}`)}
              >
                🔊 Lire le verset à l'assemblée
              </button>
              {!currentQ.isAdversaryOrMistaken && (
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => {
                    onAnchorVerse?.(currentQ.ref, currentQ.verset, "Soirée d'Église");
                    onToast?.("Verset ajouté dans ton Jardin 🌱");
                  }}
                >
                  🌱 Retenir
                </button>
              )}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                Qui remporte les +10 points de cette manche ?
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {quizSession.teams.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="btn primary small"
                    style={{ background: t.color }}
                    onClick={() => handleAwardTeams([t.id])}
                  >
                    +10 pts · {t.emoji} {t.name}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => handleAwardTeams(quizSession.teams.map((t) => t.id))}
                >
                  🤝 Égalité (+10 pts à tous)
                </button>
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => handleAwardTeams([])}
                >
                  Manche suivante (0 pt) →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}

