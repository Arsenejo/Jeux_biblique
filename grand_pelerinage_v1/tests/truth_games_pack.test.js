import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BEREAN_TEST_ITEMS,
  PROPHECY_FULFILLMENT_ITEMS,
  WHO_SAID_IT_ITEMS,
  FAITH_SHIELD_SCENARIOS,
  PARABLES_WORKSHOP_ITEMS,
  BIBLE_ATLAS_REGIONS,
  BIBLE_WORDSEARCH_GRIDS,
  CHURCH_TEAM_QUIZ_THEMES
} from "../src/data/bibleTruthGamesData.js";

import {
  evaluateBereanAnswer,
  buildProphecyRound,
  evaluateProphecyChoice,
  buildWhoSaidRound,
  evaluateWhoSaidStep,
  buildFaithShieldRound,
  evaluateFaithShieldChoice,
  buildParableRound,
  evaluateParableTruth,
  getAtlasRegion,
  evaluateAtlasPin,
  buildWordSearchGrid,
  checkWordGridSelection,
  sanitizeTeamName,
  createChurchTeamSession,
  awardChurchTeamPoints,
  getChurchTeamRanking
} from "../src/services/truthGamesEngine.js";

import { canGuestPlayMiniGame, DEFAULT_GUEST_POLICY } from "../src/services/guestAccess.js";
import { DEFAULT_GAMES_ADMIN_CONFIG } from "../src/services/adminAnalytics.js";
import { parseRouteHash, buildRouteHash } from "../src/services/navigationState.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");

const NEW_TRUTH_GAME_IDS = [
  "berean",
  "prophecy",
  "whosaid",
  "shield",
  "parables",
  "atlas",
  "wordgrid",
  "churchquiz"
];

test("Pack Vérité 1/4 — L'Épreuve des Béréens : 15 citations équilibrées (authentique, mythe, déformé) et évaluation stricte", () => {
  assert.ok(BEREAN_TEST_ITEMS.length >= 15);
  const counts = { authentique: 0, mythe: 0, deforme: 0 };
  for (const item of BEREAN_TEST_ITEMS) {
    assert.ok(counts[item.verdict] !== undefined, `Verdict invalide pour ${item.id}`);
    counts[item.verdict] += 1;
    assert.ok(item.ref && item.vraiVerset.length >= 15 && item.explication.length >= 20);
  }
  assert.ok(counts.authentique >= 4 && counts.mythe >= 4 && counts.deforme >= 4);

  const okRes = evaluateBereanAnswer(BEREAN_TEST_ITEMS[0], BEREAN_TEST_ITEMS[0].verdict);
  assert.equal(okRes.ok, true);
  assert.ok(okRes.xp > 0 && okRes.pearls >= 1);

  const koRes = evaluateBereanAnswer(BEREAN_TEST_ITEMS[0], "authentique");
  assert.equal(koRes.ok, false);
  assert.equal(koRes.xp, 0);
});

test("Pack Vérité 2/4 — Prophétie, Paroles de Vérité (avec pièges de discernement) et Bouclier de la Foi", () => {
  // Prophéties AT <-> NT
  assert.ok(PROPHECY_FULFILLMENT_ITEMS.length >= 12);
  for (let i = 0; i < PROPHECY_FULFILLMENT_ITEMS.length; i += 1) {
    const round = buildProphecyRound(i);
    assert.equal(round.options.length, 4);
    const correct = round.options.filter((o) => o.isCorrect);
    assert.equal(correct.length, 1);
    assert.equal(evaluateProphecyChoice(round, correct[0].id).ok, true);
    assert.equal(evaluateProphecyChoice(round, "d-0").ok, false);
  }

  // Paroles de Vérité (Qui a dit cela ?)
  assert.ok(WHO_SAID_IT_ITEMS.length >= 14);
  const adversaryCount = WHO_SAID_IT_ITEMS.filter((x) => x.isAdversaryOrMistaken).length;
  assert.ok(adversaryCount >= 3, "Doit inclure des paroles d'adversaires/erreurs pour exercer le discernement");
  const ws0 = buildWhoSaidRound(0);
  assert.equal(ws0.shuffledSpeakers.length, 4);
  assert.equal(ws0.shuffledContexts.length, 3);
  assert.equal(evaluateWhoSaidStep(ws0, ws0.auteur, ws0.contexte).ok, true);
  const partial = evaluateWhoSaidStep(ws0, ws0.auteur, "Mauvais contexte");
  assert.equal(partial.ok, false);
  assert.equal(partial.speakerOk, true);
  assert.equal(partial.xp, 10);

  // Bouclier de la Foi
  assert.ok(FAITH_SHIELD_SCENARIOS.length >= 12);
  for (let i = 0; i < FAITH_SHIELD_SCENARIOS.length; i += 1) {
    const round = buildFaithShieldRound(i);
    assert.equal(round.shuffledOptions.length, 4);
    assert.equal(evaluateFaithShieldChoice(round, round.correctOption.id).ok, true);
  }
});

test("Pack Vérité 3/4 — Atelier des Paraboles, Atlas 3 cartes (18 lieux) et Grilles Mots Mêlés 100 % sans collision", () => {
  // Paraboles
  assert.ok(PARABLES_WORKSHOP_ITEMS.length >= 8);
  for (let i = 0; i < PARABLES_WORKSHOP_ITEMS.length; i += 1) {
    const p = buildParableRound(i);
    assert.equal(p.pairs.length, 4);
    assert.equal(evaluateParableTruth(p, p.correctRoyaumeIndex).ok, true);
    assert.equal(evaluateParableTruth(p, (p.correctRoyaumeIndex + 1) % p.optionsRoyaume.length).ok, false);
  }

  // Atlas 3 cartes, 18 lieux valides dans [10..90]
  assert.equal(BIBLE_ATLAS_REGIONS.length, 3);
  let totalLocations = 0;
  for (let r = 0; r < BIBLE_ATLAS_REGIONS.length; r += 1) {
    const reg = getAtlasRegion(r);
    totalLocations += reg.locations.length;
    for (const loc of reg.locations) {
      assert.ok(loc.x >= 10 && loc.x <= 90 && loc.y >= 10 && loc.y <= 90, `Coordonnées hors cadre pour ${loc.id}`);
      assert.equal(evaluateAtlasPin(reg, loc.id, loc.id).ok, true);
    }
  }
  assert.equal(totalLocations, 18);

  // Grilles Mots Mêlés : TOUS les mots de TOUTES les 6 grilles doivent être placés et sélectionnables (aller & retour)
  assert.equal(BIBLE_WORDSEARCH_GRIDS.length, 6);
  for (let g = 0; g < BIBLE_WORDSEARCH_GRIDS.length; g += 1) {
    const grid = buildWordSearchGrid(g);
    assert.equal(grid.board.length, 9);
    assert.equal(grid.placements.length, grid.words.length, `Tous les mots de ${grid.id} doivent être placés`);

    const found = [];
    for (const pl of grid.placements) {
      const start = pl.cells[0];
      const end = pl.cells[pl.cells.length - 1];
      const readBack = pl.cells.map(({ r, c }) => grid.board[r][c]).join("");
      assert.equal(readBack, pl.word, `Collision détectée sur ${pl.word} dans ${grid.id}`);

      // Test sélection dans le sens inverse également !
      const check = checkWordGridSelection(grid, end, start, found);
      assert.equal(check.matched, true, `Sélection inverse doit valider ${pl.word}`);
      assert.equal(check.word, pl.word);
      found.push(check.word);
    }
  }
});

test("Pack Vérité 4/4 — Soirée d'Église (Équipes, XSS, Podium), Mode Découverte et Câblage Hub / Studio /admin", () => {
  // Sécurité nom d'équipe, validation couleur hex + podium
  assert.equal(sanitizeTeamName("<script>alert(1)</script>David", "Équipe"), "scriptalert(1)/scriptDavid");
  assert.equal(sanitizeTeamName("   ", "Équipe David"), "Équipe David");

  const quotesSession = createChurchTeamSession({
    teams: [{ id: "t1", name: "Équipe A", color: "url(javascript:alert(1))" }, { id: "t2", name: "Équipe B", color: "#2563eb" }],
    themeId: "quotes",
    roundCount: 14,
    seed: "adv-check"
  });
  assert.equal(quotesSession.teams[0].color, "#159447", "Une couleur CSS invalide doit retomber sur le hex par défaut");
  assert.equal(quotesSession.teams[1].color, "#2563eb");
  assert.ok(
    quotesSession.questions.some((q) => q.isAdversaryOrMistaken === true),
    "Le mode Soirée d'Église doit propager isAdversaryOrMistaken pour ne pas ancrer une parole d'adversaire"
  );

  for (const th of CHURCH_TEAM_QUIZ_THEMES) {
    const s = createChurchTeamSession({
      teams: [{ id: "t1", name: "Équipe A" }, { id: "t2", name: "Équipe B" }, { id: "t3", name: "Équipe C" }],
      themeId: th.id,
      roundCount: 5,
      timerSeconds: 20,
      seed: "test-seed"
    });
    assert.equal(s.teams.length, 3);
    assert.equal(s.questions.length, 5);
    assert.equal(s.finished, false);
  }

  let session = createChurchTeamSession({
    teams: [{ id: "t1", name: "David" }, { id: "t2", name: "Esther" }],
    themeId: "all",
    roundCount: 3,
    seed: "podium"
  });
  session = awardChurchTeamPoints(session, ["t2"], 10);
  session = awardChurchTeamPoints(session, ["t2"], 10);
  session = awardChurchTeamPoints(session, ["t1"], 10);
  assert.equal(session.finished, true);
  const rank = getChurchTeamRanking(session);
  assert.equal(rank[0].id, "t2");
  assert.equal(rank[0].score, 20);
  assert.equal(rank[1].score, 10);

  // Mode Découverte : les 8 nouveaux jeux sont verrouillés pour les invités par défaut et ouverts aux membres
  for (const id of NEW_TRUTH_GAME_IDS) {
    assert.equal(canGuestPlayMiniGame(id, true, DEFAULT_GUEST_POLICY, 0).allowed, false, `${id} doit exiger un compte invité`);
    assert.equal(canGuestPlayMiniGame(id, false, DEFAULT_GUEST_POLICY, 0).allowed, true, `${id} doit être ouvert aux membres`);
    assert.equal(DEFAULT_GAMES_ADMIN_CONFIG.enabledGames[id], true, `${id} doit être enregistré dans DEFAULT_GAMES_ADMIN_CONFIG`);
  }

  // Câblage React.lazy dans GamesHubView & liste Studio dans AdminPortalApp
  const hubSrc = fs.readFileSync(path.join(appRoot, "src", "features", "games", "GamesHubView.jsx"), "utf8");
  assert.ok(hubSrc.includes("lazy(() => import(\"./DiscernmentGamesView.jsx\"))"));
  assert.ok(hubSrc.includes("lazy(() => import(\"./ExplorationChurchGamesView.jsx\"))"));
  const adminSrc = fs.readFileSync(path.join(appRoot, "src", "features", "admin", "AdminPortalApp.jsx"), "utf8");
  for (const id of NEW_TRUTH_GAME_IDS) {
    assert.ok(hubSrc.includes(`id: "${id}"`), `GamesHubView doit contenir ${id}`);
    assert.ok(adminSrc.includes(`id: "${id}"`), `AdminPortalApp doit piloter ${id}`);
  }
});

test("Navigation Persistante — Hash URL préserve l'onglet et le jeu actif à l'actualisation (F5)", () => {
  assert.deepEqual(parseRouteHash("#parcours"), { tab: "Parcours", gameId: "hub" });
  assert.deepEqual(parseRouteHash("#jeux"), { tab: "Jeux", gameId: "hub" });
  assert.deepEqual(parseRouteHash("#jeux/berean"), { tab: "Jeux", gameId: "berean" });
  assert.deepEqual(parseRouteHash("#jeux/churchquiz"), { tab: "Jeux", gameId: "churchquiz" });
  assert.deepEqual(parseRouteHash("#fraternite"), { tab: "Fraternité", gameId: "hub" });
  // Rejet propre des hashes invalides ou malveillants
  assert.equal(parseRouteHash("#<script>"), null);
  assert.deepEqual(parseRouteHash("#jeux/inexistant"), { tab: "Jeux", gameId: "hub" });

  assert.equal(buildRouteHash({ tab: "Parcours" }), "#parcours");
  assert.equal(buildRouteHash({ tab: "Jeux", gameId: "atlas" }), "#jeux/atlas");
  assert.equal(buildRouteHash({ tab: "Exercice" }), "#parcours");
  assert.equal(buildRouteHash({ tab: "Fraternité" }), "#fraternite");
});

