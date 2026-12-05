import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  reconcilePelerinData,
  reconcileCarnetNotes,
  reconcilePrayers
} from "../src/services/dataReconciliation.js";

import { awardStageCompletion, updateDailyStreak } from "../src/services/progression.js";
import { generateArenaQuestion, getComboTier } from "../src/services/infiniteQuizEngine.js";

import {
  validatePrayerContent,
  reportPrayerLocally,
  getReportedPrayerIds
} from "../src/services/moderation.js";

import {
  BIBLE_CHAPTERS,
  EPOCH_STAGES,
  BIBLE_BOOKS,
  BONUS_STAGES,
  CELESTIAL_LEAGUES,
  getCurrentLeague,
  DOVE_BLESSINGS
} from "../src/data/bibleData.js";

// =========================================================================
// PILIER 1 & 3 : SYNCHRONISATION MULTI-APPAREILS & RÉSILIENCE HORS-LIGNE
// =========================================================================
test("Pilier 1 & 3: Réconciliation multi-appareils sans perte d'étapes (Union mathématique)", () => {
  const localOfflineDevice = {
    profileName: "Pèlerin Voyageur",
    xp: 80,
    pearls: 3,
    streak: 4,
    completedStages: [1, 2], // Terminé hors-ligne sur appareil A
    leitnerCards: [
      { id: "c1", ref: "Genèse 1:1", box: 2, lastReviewed: 1000 },
      { id: "c2", ref: "Psaume 23:1", box: 1, lastReviewed: 1100 }
    ],
    anchoredVerses: ["Genèse 1:1"]
  };

  const cloudDevice = {
    profileName: "Pèlerin Voyageur",
    xp: 120,
    pearls: 2,
    streak: 3,
    completedStages: [1, 3], // Terminé sur appareil B connecté
    leitnerCards: [
      { id: "c1", ref: "Genèse 1:1", box: 1, lastReviewed: 900 },
      { id: "c3", ref: "Jean 1:1", box: 1, lastReviewed: 1200 }
    ],
    anchoredVerses: ["Jean 1:1"]
  };

  const merged = reconcilePelerinData(localOfflineDevice, cloudDevice);

  // 1. Les étapes doivent être l'union stricte [1, 2, 3] sans perte de l'étape 2 hors-ligne
  assert.deepEqual(merged.completedStages.sort((a, b) => a - b), [1, 2, 3]);

  // 2. L'XP doit prendre le maximum (120) et les perles le maximum (3)
  assert.equal(merged.xp, 120);
  assert.equal(merged.pearls, 3);
  assert.equal(merged.streak, 4);

  // 3. Jardin Leitner : la boîte la plus avancée doit être conservée pour c1 (box 2)
  const cardsList = Array.isArray(merged.leitnerCards)
    ? merged.leitnerCards
    : Object.values(merged.leitnerCards || {});
  const cardC1 = cardsList.find((c) => c.id === "c1");
  assert.equal(cardC1?.box, 2);

  // 4. Les nouvelles cartes ajoutées sur l'un ou l'autre appareil sont fusionnées
  assert.equal(cardsList.length, 3);
  assert.deepEqual(merged.anchoredVerses.sort(), ["Genèse 1:1", "Jean 1:1"]);
});

test("Pilier 1 & 3: Réconciliation du Carnet spirituel personnel (Zéro doublon & confidentialité)", () => {
  const localNotes = [
    { id: "n1", date: "17 Oct", texte: "Prière du matin dans le secret", source: "Genèse 1" },
    { id: "n2", date: "17 Oct", texte: "Gratitude pour le pain quotidien", source: "Jean 6" }
  ];

  const cloudNotes = [
    { id: "n1", date: "17 Oct", texte: "Prière du matin dans le secret", source: "Genèse 1" },
    { id: "n3", date: "16 Oct", texte: "Méditation du soir", source: "Psaume 23" }
  ];

  const mergedNotes = reconcileCarnetNotes(localNotes, cloudNotes);

  // Doit contenir exactement 3 notes (n1 dédoublonnée, n2 et n3 conservées)
  assert.equal(mergedNotes.length, 3);
  const ids = mergedNotes.map((n) => n.id);
  assert.ok(ids.includes("n1"));
  assert.ok(ids.includes("n2"));
  assert.ok(ids.includes("n3"));
});

test("Pilier 1 & 3: Réconciliation des prières communautaires avec soutien incrémenté", () => {
  const localPrayers = [
    { id: "p1", auteur: "Marie", texte: "Prière pour la paix", soutiens: 2 }
  ];
  const cloudPrayers = [
    { id: "p1", auteur: "Marie", texte: "Prière pour la paix", soutiens: 5 },
    { id: "p2", auteur: "Luc", texte: "Guérison de ma sœur", soutiens: 1 }
  ];

  const merged = reconcilePrayers(localPrayers, cloudPrayers);
  assert.equal(merged.length, 2);

  // Le nombre de soutiens maximal doit être conservé
  const p1 = merged.find((p) => p.id === "p1");
  assert.equal(p1.soutiens, 5);
});

// =========================================================================
// PILIER 4 : MODÉRATION FRATERNELLE & PROTECTION DE LA VIE PRIVÉE / MINEURS
// =========================================================================
test("Pilier 4: Blocage des numéros de téléphone (Protection des mineurs & vie privée)", () => {
  const testCases = [
    "Appelez-moi au 06 12 34 56 78 pour prier",
    "Mon whatsapp est +33612345678",
    "Contact au 01.23.45.67.89",
    "Mon tel: 07-11-22-33-44"
  ];

  for (const text of testCases) {
    const res = validatePrayerContent(text, "Pèlerin");
    assert.equal(res.valid, false);
    assert.match(res.reason, /coordonnées personnelles|numéro de téléphone/i);
  }
});

test("Pilier 4: Blocage des adresses e-mail", () => {
  const res = validatePrayerContent("Écrivez-moi sur contact@eglise-partage.fr", "Pèlerin");
  assert.equal(res.valid, false);
  assert.match(res.reason, /e-mail/i);
});

test("Pilier 4: Blocage des liens web et publicités", () => {
  const testCases = [
    "Visitez https://monsite-donations.org",
    "Achetez mes cours sur www.promo-foi.com",
    "Rejoignez http://groupe.me/prière"
  ];

  for (const text of testCases) {
    const res = validatePrayerContent(text, "Pèlerin");
    assert.equal(res.valid, false);
    assert.match(res.reason, /liens externes/i);
  }
});

test("Pilier 4: Filtrage des propos blessants ou grossiers", () => {
  const res = validatePrayerContent("Cette communauté est nulle et vous êtes des idiots", "Pèlerin");
  assert.equal(res.valid, false);
  assert.match(res.reason, /bienveillance|respect/i);
});

test("Pilier 4: Validation positive d'une intention fraternelle sincère", () => {
  const res = validatePrayerContent(
    "Seigneur, je te confie ma famille et mes amis malades. Fortifie nos cœurs dans la paix.",
    "Marie"
  );
  assert.equal(res.valid, true);
  assert.equal(res.reason, "");
});

// =========================================================================
// PILIER 2 : FIABILISATION DU CONTENU BIBLIQUE (LOUIS SEGOND 1910)
// =========================================================================
test("Pilier 2: Fidélité textuelle absolue de la Louis Segond 1910", () => {
  // Genèse 1:1
  const gen1 = BIBLE_CHAPTERS["gen-1"];
  assert.ok(gen1, "Le chapitre Genèse 1 doit exister");
  const v1 = gen1.versets.find((v) => v.num === 1);
  assert.equal(v1.texte, "Au commencement, Dieu créa les cieux et la terre.");

  // Jean 1:1
  const jea1 = BIBLE_CHAPTERS["jea-1"];
  const vJea1 = jea1.versets.find((v) => v.num === 1);
  assert.equal(
    vJea1.texte,
    "Au commencement était la Parole, et la Parole était avec Dieu, et la Parole était Dieu."
  );

  // Jean 3:16
  const jea3 = BIBLE_CHAPTERS["jea-3"];
  const vJea16 = jea3.versets.find((v) => v.num === 16);
  assert.equal(
    vJea16.texte,
    "Car Dieu a tant aimé le monde qu'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu'il ait la vie éternelle."
  );

  // Psaume 23:1
  const psa23 = BIBLE_CHAPTERS["psa-23"];
  const vPsa1 = psa23.versets.find((v) => v.num === 1);
  assert.equal(vPsa1.texte, "L'Éternel est mon berger : je ne manquerai de rien.");
});

test("Pilier 2: Genèse 9:13 utilise le terme officiel Louis Segond 1910 « arc »", () => {
  const racines = EPOCH_STAGES.racines;
  const stageGen9 = racines.find((s) => s.ref === "Genèse 9:13");
  assert.ok(stageGen9, "L'étape Genèse 9:13 doit être présente dans les racines");
  assert.equal(stageGen9.motCorrect, "arc", "Le mot correct doit être « arc » selon la LSG 1910");
  assert.ok(stageGen9.options.includes("arc"), "Les options doivent inclure « arc »");
  assert.match(
    stageGen9.explication,
    /Louis Segond 1910/i,
    "L'explication doit éclairer le terme avec la LSG 1910"
  );
});

test("Pilier 2: Intégrité structurelle de tous les ateliers et étapes", () => {
  for (const [epochId, stages] of Object.entries(EPOCH_STAGES)) {
    assert.ok(stages.length > 0, `L'époque ${epochId} doit contenir des étapes`);
    for (const stage of stages) {
      assert.ok(stage.id > 0, `L'étape ${stage.id} doit avoir un ID positif`);
      assert.ok(stage.titre, `L'étape ${stage.id} doit avoir un titre`);
      assert.ok(stage.ref, `L'étape ${stage.id} doit comporter une référence biblique canonique`);
      assert.ok(
        stage.explication && stage.explication.length > 10,
        `L'étape ${stage.id} doit avoir une méditation spirituelle distincte`
      );
      assert.ok(
        stage.recompense && stage.recompense.xp > 0,
        `L'étape ${stage.id} doit avoir une récompense XP`
      );
    }
  }
});

// =========================================================================
// ATELIER DU CŒUR : GLISSER / DÉPOSER & GESTION FLUIDE DES CASES (SLOTS)
// =========================================================================
test("Atelier du Cœur: Mécanisme de glisser/déposer, placement direct, permutation et retrait", () => {
  const stageAbraham = {
    id: 3,
    titre: "La Promesse à Abraham",
    motsCorrects: ["Je te bénirai,", "et tu seras", "une source", "de bénédiction."],
    motsBanque: ["et tu seras", "Je te bénirai,", "de bénédiction.", "une source"]
  };

  // 1. Simulation : glisser un mot dans une case spécifique (ex: case 3 en premier)
  let placed = [];
  const placeWord = (word, targetIdx) => {
    const next = [...placed];
    const existing = next.indexOf(word);
    if (existing !== -1) next[existing] = null;
    next[targetIdx] = word;
    return next;
  };

  placed = placeWord("de bénédiction.", 3);
  assert.equal(placed[3], "de bénédiction.");
  assert.equal(placed.filter(Boolean).length, 1);

  // 2. Glisser le premier mot dans la case 0
  placed = placeWord("Je te bénirai,", 0);
  assert.equal(placed[0], "Je te bénirai,");
  assert.equal(placed[3], "de bénédiction.");
  assert.equal(placed.filter(Boolean).length, 2);

  // Incomplet : ne doit pas valider
  assert.equal(placed.filter(Boolean).length === stageAbraham.motsCorrects.length, false);

  // 3. Glisser les deux autres mots de façon inversée dans les cases 1 et 2
  placed = placeWord("une source", 1);
  placed = placeWord("et tu seras", 2);
  assert.equal(placed.filter(Boolean).length, 4);

  // Mauvais ordre pour l'instant
  let isSuccess = stageAbraham.motsCorrects.every((word, idx) => placed[idx] === word);
  assert.equal(isSuccess, false, "L'ordre inversé ne doit pas être validé");

  // 4. Glisser/déposer entre deux cases remplies pour permuter (swap case 1 et case 2)
  const swapSlots = (arr, src, dst) => {
    const next = [...arr];
    const temp = next[src];
    next[src] = next[dst];
    next[dst] = temp;
    return next;
  };

  placed = swapSlots(placed, 1, 2);
  assert.equal(placed[1], "et tu seras");
  assert.equal(placed[2], "une source");

  // 5. Validation finale de la promesse reconstituée
  isSuccess = stageAbraham.motsCorrects.every((word, idx) => placed[idx] === word);
  assert.equal(isSuccess, true, "L'ordre rétabli par glisser/déposer doit être validé avec succès");

  // 6. Glisser vers la banque pour retirer
  placed[3] = null;
  assert.equal(placed.filter(Boolean).length, 3);
  assert.equal(placed.includes("de bénédiction."), false);
});

// =========================================================================
// PACK D'ÉLÉVATION : NOUVEAUX EXERCICES, LIGUES CÉLESTES & COLOMBE
// =========================================================================
test("Pack d'Élévation 1: Intégrité des 9 étapes bonus (IDs 73-81) et diversité des formats", () => {
  assert.equal(BONUS_STAGES.length, 9, "Il doit y avoir exactement 9 étapes bonus");

  // Vérification des types d'exercices
  const pairsStages = BONUS_STAGES.filter((s) => s.type === "pairs");
  const tfStages = BONUS_STAGES.filter((s) => s.type === "truefalse");
  const whosaidStages = BONUS_STAGES.filter((s) => s.type === "whosaid");

  assert.equal(pairsStages.length, 3, "Il doit y avoir 3 étapes de paires");
  assert.equal(tfStages.length, 3, "Il doit y avoir 3 étapes vrai/faux");
  assert.equal(whosaidStages.length, 3, "Il doit y avoir 3 étapes qui a dit");

  // Chaque étape doit avoir id, titre, ref, explication, recompense
  BONUS_STAGES.forEach((stage) => {
    assert.ok(stage.id >= 73 && stage.id <= 81, `ID valide pour étape ${stage.id}`);
    assert.ok(stage.titre && stage.titre.length > 5, `Titre valide pour ${stage.id}`);
    assert.ok(stage.ref, `Référence requise pour ${stage.id}`);
    assert.ok(stage.explication, `Explication requise pour ${stage.id}`);
    assert.ok(stage.recompense?.xp > 0, `XP requis pour ${stage.id}`);
  });
});

test("Pack d'Élévation 2: Système de Ligues Célestes et calcul de promotion", () => {
  assert.equal(CELESTIAL_LEAGUES.length, 6, "6 Ligues célestes définies");

  // Vérification de la ligue de départ (0 XP -> Airain)
  const start = getCurrentLeague(0);
  assert.equal(start.league.id, "airain");
  assert.equal(start.league.nom, "Airain");
  assert.equal(start.nextLeague?.id, "argent");

  // Vérification à 100 XP -> Argent
  const argent = getCurrentLeague(100);
  assert.equal(argent.league.id, "argent");
  assert.equal(argent.league.nom, "Argent");

  // Vérification à 350 XP -> Or avec progression calculée
  const orLeague = getCurrentLeague(350);
  assert.equal(orLeague.league.id, "or");
  assert.ok(orLeague.progress >= 0 && orLeague.progress <= 100);

  // Vérification Diamant Céleste (1500+ XP)
  const diamant = getCurrentLeague(2000);
  assert.equal(diamant.league.id, "diamant");
  assert.equal(diamant.nextLeague, null);
  assert.equal(diamant.progress, 100);
});

test("Pack d'Élévation 3: Logique de validation des Paires, Vrai/Faux et Qui a dit ?", () => {
  // Test Paires (Étape 73)
  const stagePairs = BONUS_STAGES.find((s) => s.id === 73);
  assert.equal(stagePairs.pairs.length, 4);
  assert.equal(stagePairs.pairs[0].left, "Noé");

  // Test Vrai/Faux (Étape 76)
  const stageTf = BONUS_STAGES.find((s) => s.id === 76);
  assert.equal(stageTf.isTrue, true);

  // Test Qui a dit (Étape 79)
  const stageWhosaid = BONUS_STAGES.find((s) => s.id === 79);
  assert.equal(stageWhosaid.correctSpeaker, "Siméon");
  assert.ok(stageWhosaid.speakers.some((sp) => sp.nom === "Siméon"));
});

// =========================================================================
// STABILISATION V1.2 : RÉGRESSION PROFIL VIERGE, SÉRIE QUOTIDIENNE & ARÈNE
// =========================================================================
test("Stabilisation V1.2: Un profil vierge réconcilié reste vierge (0 étape, série 0, fusion livres maîtrisés)", () => {
  const fresh = reconcilePelerinData({}, {});
  assert.deepEqual(fresh.completedStages, []);
  assert.equal(fresh.streak, 0);

  const mergedBooks = reconcilePelerinData(
    { saved: { completedStages: [1], masteredBooks: ["gen", "psa"] } },
    { saved: { completedStages: [1], masteredBooks: ["psa", "jea"] } }
  );
  assert.deepEqual(mergedBooks.saved.masteredBooks.sort(), ["gen", "jea", "psa"]);
});

test("Stabilisation V1.2: Calcul et incrément de la série quotidienne (streak)", () => {
  const day100 = 100 * 86400000 + 3600000;
  const day101 = 101 * 86400000 + 3600000;
  const day104 = 104 * 86400000 + 3600000;

  const s1 = updateDailyStreak({ streak: 0 }, day100);
  assert.equal(s1.streak, 1);

  const sameDay = updateDailyStreak({ streak: s1.streak, lastActiveDay: s1.lastActiveDay }, day100 + 7200000);
  assert.equal(sameDay.streak, 1);

  const nextDay = updateDailyStreak({ streak: sameDay.streak, lastActiveDay: sameDay.lastActiveDay }, day101);
  assert.equal(nextDay.streak, 2);

  const broken = updateDailyStreak({ streak: nextDay.streak, lastActiveDay: nextDay.lastActiveDay }, day104);
  assert.equal(broken.streak, 1);

  const stage = EPOCH_STAGES.racines.find((s) => s.id === 1);
  const completed = awardStageCompletion({ completedStages: [], xp: 0, pearls: 0, streak: 0 }, stage, day100);
  assert.equal(completed.saved.streak, 1);
  assert.equal(completed.saved.lastActiveDay, 100);
});

test("Stabilisation V1.2: Moteur Arène Infinie sans crash sur Vrai/Faux et Qui a dit ?", () => {
  assert.equal(getComboTier(0).multiplier, 1.0);
  assert.equal(getComboTier(10).multiplier, 2.0);

  for (let i = 0; i < 60; i++) {
    const q = generateArenaQuestion("intermediaire", i);
    assert.ok(q && q.id && q.titre && q.consigne);
    if (q.type === "truefalse" || q.type === "qcm") {
      assert.ok(Array.isArray(q.options) && q.options.length >= 2, `Options requises pour ${q.type}`);
    }
    if (q.type === "whosaid") {
      assert.ok(Array.isArray(q.speakers) && q.speakers.length >= 2);
      q.speakers.forEach((sp) => {
        assert.equal(typeof sp, "object");
        assert.ok(typeof sp.nom === "string" && sp.nom.length > 0);
      });
    }
  }
});

test("Stabilisation V1.2: Tous les 18 chapitres bibliques, BONUS_STAGES, Arène et 66 Livres sont branchés dans main.jsx", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const mainContent = fs.readFileSync(path.resolve(__dirname, "../src/main.jsx"), "utf-8");

  assert.equal(Object.keys(BIBLE_CHAPTERS).length, 18, "BIBLE_CHAPTERS doit contenir les 18 chapitres");
  for (const chKey of Object.keys(BIBLE_CHAPTERS)) {
    assert.ok(mainContent.includes(`"${chKey}"`), `Le chapitre ${chKey} doit être accessible dans BOOK_CHAPTERS_MAP de main.jsx`);
  }
  assert.ok(mainContent.includes("InfiniteArenaModal"), "InfiniteArenaModal doit être monté dans main.jsx");
  assert.ok(mainContent.includes("Bible66BooksModal"), "Bible66BooksModal doit être monté dans main.jsx");
  assert.ok(mainContent.includes("BONUS_STAGES.filter"), "BONUS_STAGES doit être affiché dans le Parcours de main.jsx");
  assert.ok(mainContent.includes("loadCarnetNotes"), "loadCarnetNotes doit charger le Carnet Cloud dans main.jsx");
});


