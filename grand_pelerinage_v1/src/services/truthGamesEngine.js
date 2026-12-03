/**
 * MOTEUR PUR — PACK COMPLET DES 8 JEUX DE VÉRITÉ & DISCERNEMENT BIBLIQUE (V2.1)
 * 100 % pur et déterministe (aucune dépendance DOM, testable directement avec node --test).
 */

import {
  BEREAN_TEST_ITEMS,
  PROPHECY_FULFILLMENT_ITEMS,
  WHO_SAID_IT_ITEMS,
  FAITH_SHIELD_SCENARIOS,
  PARABLES_WORKSHOP_ITEMS,
  BIBLE_ATLAS_REGIONS,
  BIBLE_WORDSEARCH_GRIDS,
  CHURCH_TEAM_QUIZ_THEMES,
  DEFAULT_CHURCH_TEAMS
} from "../data/bibleTruthGamesData.js";

function seededHash(str) {
  let h = 2166136261;
  const s = String(str || "pelerinage");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function deterministicShuffle(items, seed = "v21") {
  const arr = [...(items || [])];
  let state = seededHash(seed) || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* 1. L'ÉPREUVE DES BÉRÉENS */
export const BEREAN_VERDICTS = [
  { id: "authentique", label: "✅ Verset authentique", desc: "Écrit tel quel dans la Bible (LSG 1910)" },
  { id: "mythe", label: "🚫 Dicton humain", desc: "Expression populaire absente de la Bible" },
  { id: "deforme", label: "⚠️ Verset déformé", desc: "Verset réel mais modifié ou sorti de son sens" }
];

export function evaluateBereanAnswer(item, chosenVerdict) {
  if (!item) return { ok: false, xp: 0, pearls: 0, stars: 0 };
  const ok = String(chosenVerdict) === String(item.verdict);
  return {
    ok,
    expectedVerdict: item.verdict,
    xp: ok ? 20 : 0,
    pearls: ok ? 1 : 0,
    stars: ok ? 3 : 0
  };
}

/* 2. PROPHÉTIE & ACCOMPLISSEMENT */
export function buildProphecyRound(index = 0, seed = "prophecy") {
  const safeIdx = ((Number(index) || 0) % PROPHECY_FULFILLMENT_ITEMS.length + PROPHECY_FULFILLMENT_ITEMS.length) % PROPHECY_FULFILLMENT_ITEMS.length;
  const item = PROPHECY_FULFILLMENT_ITEMS[safeIdx];
  const rawOptions = [
    { id: "correct", ref: item.ntRef, texte: item.ntTexte, isCorrect: true },
    ...item.distracteurs.map((d, i) => ({ id: `d-${i}`, ref: d.ref, texte: d.texte, isCorrect: false }))
  ];
  return {
    ...item,
    index: safeIdx,
    options: deterministicShuffle(rawOptions, `${seed}-${item.id}`)
  };
}

export function evaluateProphecyChoice(round, optionId) {
  const chosen = (round?.options || []).find((o) => o.id === optionId);
  const ok = Boolean(chosen?.isCorrect);
  return {
    ok,
    xp: ok ? 25 : 0,
    pearls: ok ? 1 : 0,
    stars: ok ? 3 : 0
  };
}

/* 3. PAROLES DE VÉRITÉ — QUI A DIT CELA ? */
export function buildWhoSaidRound(index = 0, seed = "whosaid") {
  const safeIdx = ((Number(index) || 0) % WHO_SAID_IT_ITEMS.length + WHO_SAID_IT_ITEMS.length) % WHO_SAID_IT_ITEMS.length;
  const item = WHO_SAID_IT_ITEMS[safeIdx];
  return {
    ...item,
    index: safeIdx,
    shuffledSpeakers: deterministicShuffle(item.optionsAuteur, `${seed}-spk-${item.id}`),
    shuffledContexts: deterministicShuffle(item.optionsContexte, `${seed}-ctx-${item.id}`)
  };
}

export function evaluateWhoSaidStep(item, chosenSpeaker, chosenContext) {
  const speakerOk = String(chosenSpeaker) === String(item?.auteur);
  const contextOk = String(chosenContext) === String(item?.contexte);
  const ok = speakerOk && contextOk;
  return {
    ok,
    speakerOk,
    contextOk,
    xp: ok ? 25 : speakerOk ? 10 : 0,
    pearls: ok ? 1 : 0,
    stars: ok ? 3 : speakerOk ? 1 : 0
  };
}

/* 4. LE BOUCLIER DE LA FOI */
export function buildFaithShieldRound(index = 0, seed = "shield") {
  const safeIdx = ((Number(index) || 0) % FAITH_SHIELD_SCENARIOS.length + FAITH_SHIELD_SCENARIOS.length) % FAITH_SHIELD_SCENARIOS.length;
  const item = FAITH_SHIELD_SCENARIOS[safeIdx];
  const indexedOptions = item.options.map((opt, idx) => ({
    ...opt,
    id: `opt-${idx}`,
    isCorrect: idx === item.correctIndex
  }));
  return {
    ...item,
    index: safeIdx,
    shuffledOptions: deterministicShuffle(indexedOptions, `${seed}-${item.id}`),
    correctOption: indexedOptions[item.correctIndex]
  };
}

export function evaluateFaithShieldChoice(round, optionId) {
  const chosen = (round?.shuffledOptions || []).find((o) => o.id === optionId);
  const ok = Boolean(chosen?.isCorrect);
  return {
    ok,
    chosen,
    correctOption: round?.correctOption || null,
    xp: ok ? 25 : 0,
    pearls: ok ? 1 : 0,
    stars: ok ? 3 : 0
  };
}

/* 5. L'ATELIER DES PARABOLES */
export function buildParableRound(index = 0, seed = "parable") {
  const safeIdx = ((Number(index) || 0) % PARABLES_WORKSHOP_ITEMS.length + PARABLES_WORKSHOP_ITEMS.length) % PARABLES_WORKSHOP_ITEMS.length;
  const item = PARABLES_WORKSHOP_ITEMS[safeIdx];
  return {
    ...item,
    index: safeIdx,
    leftSymbols: item.pairs.map((p) => ({ id: p.id, symbole: p.symbole })),
    rightMeanings: deterministicShuffle(
      item.pairs.map((p) => ({ id: p.id, sens: p.sens })),
      `${seed}-${item.id}`
    )
  };
}

export function evaluateParableTruth(parable, optionIndex) {
  const ok = Number(optionIndex) === Number(parable?.correctRoyaumeIndex);
  return {
    ok,
    xp: ok ? 30 : 0,
    pearls: ok ? 2 : 0,
    stars: ok ? 3 : 0
  };
}

/* 6. L'ATLAS DU PÈLERIN */
export function getAtlasRegion(regionIndex = 0) {
  const safeIdx = ((Number(regionIndex) || 0) % BIBLE_ATLAS_REGIONS.length + BIBLE_ATLAS_REGIONS.length) % BIBLE_ATLAS_REGIONS.length;
  return { ...BIBLE_ATLAS_REGIONS[safeIdx], index: safeIdx };
}

export function evaluateAtlasPin(region, targetLocationId, clickedLocationId) {
  const target = (region?.locations || []).find((l) => l.id === targetLocationId) || null;
  const clicked = (region?.locations || []).find((l) => l.id === clickedLocationId) || null;
  const ok = Boolean(target && clicked && target.id === clicked.id);
  return {
    ok,
    target,
    clicked,
    xp: ok ? 20 : 0,
    pearls: ok ? 1 : 0,
    stars: ok ? 3 : 0
  };
}

/* 7. GRILLES DES ÉCRITURES (MOTS MÊLÉS 9x9 DÉTERMINISTES SANS COLLISION) */
const FILLER_ALPHABET = "AEIOURLNSTCBMDPVG";

export function buildWordSearchGrid(gridIndex = 0) {
  const safeIdx = ((Number(gridIndex) || 0) % BIBLE_WORDSEARCH_GRIDS.length + BIBLE_WORDSEARCH_GRIDS.length) % BIBLE_WORDSEARCH_GRIDS.length;
  const spec = BIBLE_WORDSEARCH_GRIDS[safeIdx];
  const size = spec.size || 9;
  const board = Array.from({ length: size }, () => Array.from({ length: size }, () => null));
  const placements = [];

  // Tri décroissant par longueur pour garantir un placement 100 % sans collision
  const sortedWords = [...spec.words].sort((a, b) => b.word.length - a.word.length);
  let rng = seededHash(`wg-${spec.id}`) || 1;
  const nextRand = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng;
  };

  for (let wIdx = 0; wIdx < sortedWords.length; wIdx += 1) {
    const entry = sortedWords[wIdx];
    const letters = String(entry.word || "").toUpperCase();
    const preferredHorizontal = wIdx % 2 === 0;
    const dirs = preferredHorizontal
      ? [{ dr: 0, dc: 1 }, { dr: 1, dc: 0 }]
      : [{ dr: 1, dc: 0 }, { dr: 0, dc: 1 }];

    let placed = null;
    for (const dir of dirs) {
      const candidates = [];
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          const endR = r + dir.dr * (letters.length - 1);
          const endC = c + dir.dc * (letters.length - 1);
          if (endR >= size || endC >= size) continue;
          let fits = true;
          let overlaps = 0;
          for (let k = 0; k < letters.length; k += 1) {
            const cell = board[r + dir.dr * k][c + dir.dc * k];
            if (cell !== null && cell !== letters[k]) {
              fits = false;
              break;
            }
            if (cell === letters[k]) overlaps += 1;
          }
          if (fits) candidates.push({ r, c, dr: dir.dr, dc: dir.dc, overlaps });
        }
      }
      if (candidates.length > 0) {
        // Favoriser les intersections propres ou une position déterministe variée
        candidates.sort((a, b) => b.overlaps - a.overlaps);
        const topPool = candidates.slice(0, Math.min(4, candidates.length));
        const pick = topPool[nextRand() % topPool.length];
        const cells = [];
        for (let k = 0; k < letters.length; k += 1) {
          const rr = pick.r + pick.dr * k;
          const cc = pick.c + pick.dc * k;
          board[rr][cc] = letters[k];
          cells.push({ r: rr, c: cc });
        }
        placed = { word: letters, cells, dr: pick.dr, dc: pick.dc };
        break;
      }
    }

    if (placed) {
      placements.push(placed);
    }
  }

  // Compléter les cases libres avec des lettres françaises naturelles
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (board[r][c] === null) {
        board[r][c] = FILLER_ALPHABET[nextRand() % FILLER_ALPHABET.length];
      }
    }
  }

  return {
    ...spec,
    index: safeIdx,
    size,
    board,
    placements
  };
}

export function extractLineCells(start, end) {
  if (!start || !end) return [];
  const dr = end.r - start.r;
  const dc = end.c - start.c;
  if (dr !== 0 && dc !== 0) return [];
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const stepR = steps === 0 ? 0 : Math.sign(dr);
  const stepC = steps === 0 ? 0 : Math.sign(dc);
  const cells = [];
  for (let i = 0; i <= steps; i += 1) {
    cells.push({ r: start.r + stepR * i, c: start.c + stepC * i });
  }
  return cells;
}

export function checkWordGridSelection(grid, start, end, foundWords = []) {
  const cells = extractLineCells(start, end);
  if (cells.length < 2 || !grid?.board) {
    return { matched: false, word: null, cells: [] };
  }
  const forward = cells.map(({ r, c }) => grid.board[r]?.[c] || "").join("");
  const backward = [...forward].reverse().join("");
  const foundSet = new Set(foundWords);
  const target = (grid.words || []).find(
    (w) => !foundSet.has(w.word) && (w.word === forward || w.word === backward)
  );
  if (!target) {
    return { matched: false, word: null, cells };
  }
  return { matched: true, word: target.word, entry: target, cells };
}

/* 8. SOIRÉE D'ÉGLISE / CULTE FAMILIAL — QUIZ EN ÉQUIPES */
function buildChurchQuizPool(themeId = "all") {
  const bereanQs = BEREAN_TEST_ITEMS.map((b) => ({
    id: `cq-${b.id}`,
    badge: "⚖️ Discernement",
    question: `Est-ce vraiment dans la Bible ? « ${b.citation} »`,
    reponse:
      b.verdict === "authentique"
        ? `✅ Verset authentique (${b.ref})`
        : b.verdict === "mythe"
          ? `🚫 Dicton humain absent de la Bible`
          : `⚠️ Verset déformé (voir ${b.ref})`,
    ref: b.ref,
    verset: b.vraiVerset,
    explication: b.explication
  }));

  const prophecyQs = PROPHECY_FULFILLMENT_ITEMS.map((p) => ({
    id: `cq-${p.id}`,
    badge: `🔭 Prophétie (${p.atRef})`,
    question: `Comment s'accomplit cette prophétie : « ${p.atTexte} » ?`,
    reponse: `${p.ntRef} — ${p.theme}`,
    ref: p.ntRef,
    verset: p.ntTexte,
    explication: p.pont
  }));

  const quoteQs = WHO_SAID_IT_ITEMS.map((w) => ({
    id: `cq-${w.id}`,
    badge: "💬 Qui a dit cela ?",
    question: `Qui a prononcé cette parole et dans quel contexte ? « ${w.citation} »`,
    reponse: `${w.auteur} (${w.ref})`,
    ref: w.ref,
    verset: w.citation,
    isAdversaryOrMistaken: Boolean(w.isAdversaryOrMistaken),
    explication: w.alerteDiscernement ? `${w.contexte} — ${w.alerteDiscernement}` : w.contexte
  }));

  const practicalQs = [
    ...FAITH_SHIELD_SCENARIOS.map((s) => {
      const good = s.options[s.correctIndex];
      return {
        id: `cq-${s.id}`,
        badge: `🛡️ ${s.domaine}`,
        question: s.situation,
        reponse: `${good.label} (${good.ref})`,
        ref: good.ref,
        verset: good.verset,
        explication: s.application
      };
    }),
    ...PARABLES_WORKSHOP_ITEMS.map((p) => ({
      id: `cq-${p.id}`,
      badge: `🌾 ${p.titre}`,
      question: `${p.titre} (${p.ref}) — ${p.questionRoyaume}`,
      reponse: p.optionsRoyaume[p.correctRoyaumeIndex],
      ref: p.ref,
      verset: p.versetCle,
      explication: p.pairs.map((pair) => `${pair.symbole} : ${pair.sens}`).join(" · ")
    }))
  ];

  if (themeId === "berean") return bereanQs;
  if (themeId === "prophecy") return prophecyQs;
  if (themeId === "quotes") return quoteQs;
  if (themeId === "practical") return practicalQs;
  return [...bereanQs, ...prophecyQs, ...quoteQs, ...practicalQs];
}

export function sanitizeTeamName(name, fallback = "Équipe") {
  const clean = String(name || "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, 26);
  return clean.length >= 2 ? clean : fallback;
}

export function createChurchTeamSession({
  teams = DEFAULT_CHURCH_TEAMS.slice(0, 2),
  themeId = "all",
  roundCount = 8,
  timerSeconds = 20,
  seed = String(Date.now())
} = {}) {
  const normalizedTeams = (Array.isArray(teams) && teams.length >= 2 ? teams : DEFAULT_CHURCH_TEAMS.slice(0, 2))
    .slice(0, 4)
    .map((t, i) => {
      const def = DEFAULT_CHURCH_TEAMS[i] || DEFAULT_CHURCH_TEAMS[0];
      const safeColor = typeof t.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(t.color) ? t.color : def.color;
      return {
        id: t.id || `team-${i + 1}`,
        name: sanitizeTeamName(t.name, def.name),
        color: safeColor,
        emoji: t.emoji || def.emoji,
        score: 0
      };
    });

  const safeTheme = CHURCH_TEAM_QUIZ_THEMES.some((t) => t.id === themeId) ? themeId : "all";
  const pool = deterministicShuffle(buildChurchQuizPool(safeTheme), `${safeTheme}-${seed}`);
  const count = Math.max(3, Math.min(20, Math.min(pool.length, Number(roundCount) || 8)));

  return {
    themeId: safeTheme,
    timerSeconds: [0, 15, 20, 30].includes(Number(timerSeconds)) ? Number(timerSeconds) : 20,
    teams: normalizedTeams,
    questions: pool.slice(0, count),
    currentIndex: 0,
    finished: false
  };
}

export function awardChurchTeamPoints(session, winningTeamIds = [], pointsPerTeam = 10) {
  if (!session) return null;
  const winSet = new Set(Array.isArray(winningTeamIds) ? winningTeamIds : [winningTeamIds]);
  const updatedTeams = session.teams.map((t) =>
    winSet.has(t.id) ? { ...t, score: t.score + pointsPerTeam } : t
  );
  const nextIndex = session.currentIndex + 1;
  const finished = nextIndex >= session.questions.length;
  return {
    ...session,
    teams: updatedTeams,
    currentIndex: finished ? session.currentIndex : nextIndex,
    finished
  };
}

export function getChurchTeamRanking(session) {
  if (!session?.teams) return [];
  return [...session.teams].sort((a, b) => b.score - a.score);
}

