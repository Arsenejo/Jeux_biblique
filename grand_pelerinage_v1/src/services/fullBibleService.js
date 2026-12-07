/**
 * Service de lecture intégrale de la Sainte Bible — Version Louis Segond 1910 (Domaine public)
 * 66 livres canoniques · 1 189 chapitres · Cache local hors-ligne + double source redondante.
 */

export const FULL_BIBLE_BOOKS = [
  // ANCIEN TESTAMENT (39 livres)
  { nr: 1, id: "gen", nom: "Genèse", testament: "AT", chapters: 50 },
  { nr: 2, id: "exo", nom: "Exode", testament: "AT", chapters: 40 },
  { nr: 3, id: "lev", nom: "Lévitique", testament: "AT", chapters: 27 },
  { nr: 4, id: "nom", nom: "Nombres", testament: "AT", chapters: 36 },
  { nr: 5, id: "deu", nom: "Deutéronome", testament: "AT", chapters: 34 },
  { nr: 6, id: "jos", nom: "Josué", testament: "AT", chapters: 24 },
  { nr: 7, id: "jug", nom: "Juges", testament: "AT", chapters: 21 },
  { nr: 8, id: "rut", nom: "Ruth", testament: "AT", chapters: 4 },
  { nr: 9, id: "1sa", nom: "1 Samuel", testament: "AT", chapters: 31 },
  { nr: 10, id: "2sa", nom: "2 Samuel", testament: "AT", chapters: 24 },
  { nr: 11, id: "1ro", nom: "1 Rois", testament: "AT", chapters: 22 },
  { nr: 12, id: "2ro", nom: "2 Rois", testament: "AT", chapters: 25 },
  { nr: 13, id: "1ch", nom: "1 Chroniques", testament: "AT", chapters: 29 },
  { nr: 14, id: "2ch", nom: "2 Chroniques", testament: "AT", chapters: 36 },
  { nr: 15, id: "esd", nom: "Esdras", testament: "AT", chapters: 10 },
  { nr: 16, id: "neh", nom: "Néhémie", testament: "AT", chapters: 13 },
  { nr: 17, id: "est", nom: "Esther", testament: "AT", chapters: 10 },
  { nr: 18, id: "job", nom: "Job", testament: "AT", chapters: 42 },
  { nr: 19, id: "psa", nom: "Psaumes", testament: "AT", chapters: 150 },
  { nr: 20, id: "pro", nom: "Proverbes", testament: "AT", chapters: 31 },
  { nr: 21, id: "ecc", nom: "Ecclésiaste", testament: "AT", chapters: 12 },
  { nr: 22, id: "can", nom: "Cantique des Cantiques", testament: "AT", chapters: 8 },
  { nr: 23, id: "esa", nom: "Ésaïe", testament: "AT", chapters: 66 },
  { nr: 24, id: "jer", nom: "Jérémie", testament: "AT", chapters: 52 },
  { nr: 25, id: "lam", nom: "Lamentations", testament: "AT", chapters: 5 },
  { nr: 26, id: "eze", nom: "Ézéchiel", testament: "AT", chapters: 48 },
  { nr: 27, id: "dan", nom: "Daniel", testament: "AT", chapters: 12 },
  { nr: 28, id: "ose", nom: "Osée", testament: "AT", chapters: 14 },
  { nr: 29, id: "joe", nom: "Joël", testament: "AT", chapters: 3 },
  { nr: 30, id: "amo", nom: "Amos", testament: "AT", chapters: 9 },
  { nr: 31, id: "abd", nom: "Abdias", testament: "AT", chapters: 1 },
  { nr: 32, id: "jon", nom: "Jonas", testament: "AT", chapters: 4 },
  { nr: 33, id: "mic", nom: "Michée", testament: "AT", chapters: 7 },
  { nr: 34, id: "nah", nom: "Nahum", testament: "AT", chapters: 3 },
  { nr: 35, id: "hab", nom: "Habakuk", testament: "AT", chapters: 3 },
  { nr: 36, id: "sop", nom: "Sophonie", testament: "AT", chapters: 3 },
  { nr: 37, id: "agg", nom: "Aggée", testament: "AT", chapters: 2 },
  { nr: 38, id: "zac", nom: "Zacharie", testament: "AT", chapters: 14 },
  { nr: 39, id: "mal", nom: "Malachie", testament: "AT", chapters: 4 },
  // NOUVEAU TESTAMENT (27 livres)
  { nr: 40, id: "mat", nom: "Matthieu", testament: "NT", chapters: 28 },
  { nr: 41, id: "mar", nom: "Marc", testament: "NT", chapters: 16 },
  { nr: 42, id: "luc", nom: "Luc", testament: "NT", chapters: 24 },
  { nr: 43, id: "jea", nom: "Jean", testament: "NT", chapters: 21 },
  { nr: 44, id: "act", nom: "Actes", testament: "NT", chapters: 28 },
  { nr: 45, id: "rom", nom: "Romains", testament: "NT", chapters: 16 },
  { nr: 46, id: "1co", nom: "1 Corinthiens", testament: "NT", chapters: 16 },
  { nr: 47, id: "2co", nom: "2 Corinthiens", testament: "NT", chapters: 13 },
  { nr: 48, id: "gal", nom: "Galates", testament: "NT", chapters: 6 },
  { nr: 49, id: "eph", nom: "Éphésiens", testament: "NT", chapters: 6 },
  { nr: 50, id: "phi", nom: "Philippiens", testament: "NT", chapters: 4 },
  { nr: 51, id: "col", nom: "Colossiens", testament: "NT", chapters: 4 },
  { nr: 52, id: "1th", nom: "1 Thessaloniciens", testament: "NT", chapters: 5 },
  { nr: 53, id: "2th", nom: "2 Thessaloniciens", testament: "NT", chapters: 3 },
  { nr: 54, id: "1ti", nom: "1 Timothée", testament: "NT", chapters: 6 },
  { nr: 55, id: "2ti", nom: "2 Timothée", testament: "NT", chapters: 4 },
  { nr: 56, id: "tit", nom: "Tite", testament: "NT", chapters: 3 },
  { nr: 57, id: "phm", nom: "Philémon", testament: "NT", chapters: 1 },
  { nr: 58, id: "heb", nom: "Hébreux", testament: "NT", chapters: 13 },
  { nr: 59, id: "jac", nom: "Jacques", testament: "NT", chapters: 5 },
  { nr: 60, id: "1pi", nom: "1 Pierre", testament: "NT", chapters: 5 },
  { nr: 61, id: "2pi", nom: "2 Pierre", testament: "NT", chapters: 3 },
  { nr: 62, id: "1je", nom: "1 Jean", testament: "NT", chapters: 5 },
  { nr: 63, id: "2je", nom: "2 Jean", testament: "NT", chapters: 1 },
  { nr: 64, id: "3je", nom: "3 Jean", testament: "NT", chapters: 1 },
  { nr: 65, id: "jud", nom: "Jude", testament: "NT", chapters: 1 },
  { nr: 66, id: "apo", nom: "Apocalypse", testament: "NT", chapters: 22 }
];

export const TOTAL_BIBLE_CHAPTERS = FULL_BIBLE_BOOKS.reduce((sum, b) => sum + b.chapters, 0); // 1189

const CACHE_KEY = "pelerinage_lsg1910_chapters_cache_v1";
const MAX_CACHED_CHAPTERS = 25;
const memoryCache = new Map();

export function findBibleBookById(bookId = "gen") {
  const clean = String(bookId || "gen").toLowerCase();
  const alias = clean === "1jn" ? "1je" : clean === "2jn" ? "2je" : clean === "3jn" ? "3je" : clean;
  return FULL_BIBLE_BOOKS.find((b) => b.id === alias) || FULL_BIBLE_BOOKS[0];
}

function readLocalCache(cacheId) {
  if (memoryCache.has(cacheId)) return memoryCache.get(cacheId);
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed[cacheId]) {
      memoryCache.set(cacheId, parsed[cacheId]);
      return parsed[cacheId];
    }
  } catch {}
  return null;
}

function writeLocalCache(cacheId, chapterObj) {
  memoryCache.set(cacheId, chapterObj);
  try {
    if (typeof localStorage === "undefined") return;
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const keys = Object.keys(parsed);
    if (keys.length >= MAX_CACHED_CHAPTERS) {
      delete parsed[keys[0]];
    }
    parsed[cacheId] = chapterObj;
    localStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
  } catch {}
}

function cleanVerseText(str = "") {
  return String(str || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Charge un chapitre complet de la Bible Louis Segond 1910 (66 livres, 1 189 chapitres).
 * Utilise GetBible v2 (ls1910) avec repli automatique sur Bolls.life (FRLSG), puis fallback local hors-ligne.
 */
export async function fetchFullBibleChapter(bookId, chapterNum, localFallbackChapters = {}) {
  const book = findBibleBookById(bookId);
  const safeChapter = Math.min(book.chapters, Math.max(1, Number(chapterNum) || 1));
  const key = `${book.id}-${safeChapter}`;
  const localMatch = localFallbackChapters[key] || (book.id === "1je" ? localFallbackChapters[`1jn-${safeChapter}`] : null);
  const keyNums = new Set((localMatch?.versets || []).filter((v) => v.cle).map((v) => Number(v.num)));

  const cached = readLocalCache(key);
  if (cached && Array.isArray(cached.versets) && cached.versets.length > 0) {
    return { ...cached, source: "cache" };
  }

  // Source 1 : api.getbible.net/v2/ls1910 (Domaine public Louis Segond 1910)
  try {
    const resp = await fetch(`https://api.getbible.net/v2/ls1910/${book.nr}/${safeChapter}.json`, {
      signal: AbortSignal.timeout(8000)
    });
    if (resp.ok) {
      const data = await resp.json();
      const verses = (data?.verses || [])
        .map((v) => ({
          num: Number(v.verse),
          texte: cleanVerseText(v.text),
          cle: keyNums.has(Number(v.verse))
        }))
        .filter((v) => v.num > 0 && v.texte);
      if (verses.length > 0) {
        const result = {
          livre: book.nom,
          bookId: book.id,
          bookNr: book.nr,
          chapitre: safeChapter,
          titre: localMatch?.titre || `${book.nom} — Chapitre ${safeChapter}`,
          versets: verses,
          fullChapter: true
        };
        writeLocalCache(key, result);
        return { ...result, source: "getbible" };
      }
    }
  } catch {}

  // Source 2 : bolls.life (FRLSG — Louis Segond 1910)
  try {
    const resp = await fetch(`https://bolls.life/get-text/FRLSG/${book.nr}/${safeChapter}/`, {
      signal: AbortSignal.timeout(8000)
    });
    if (resp.ok) {
      const arr = await resp.json();
      if (Array.isArray(arr) && arr.length > 0) {
        const verses = arr
          .map((v) => ({
            num: Number(v.verse),
            texte: cleanVerseText(v.text),
            cle: keyNums.has(Number(v.verse))
          }))
          .filter((v) => v.num > 0 && v.texte);
        if (verses.length > 0) {
          const result = {
            livre: book.nom,
            bookId: book.id,
            bookNr: book.nr,
            chapitre: safeChapter,
            titre: localMatch?.titre || `${book.nom} — Chapitre ${safeChapter}`,
            versets: verses,
            fullChapter: true
          };
          writeLocalCache(key, result);
          return { ...result, source: "bolls" };
        }
      }
    }
  } catch {}

  // Repli hors-ligne : passage d'étude embarqué s'il existe
  if (localMatch) {
    return {
      ...localMatch,
      livre: book.nom,
      bookId: book.id,
      bookNr: book.nr,
      chapitre: safeChapter,
      fullChapter: false,
      source: "offline"
    };
  }

  return {
    livre: book.nom,
    bookId: book.id,
    bookNr: book.nr,
    chapitre: safeChapter,
    titre: `${book.nom} — Chapitre ${safeChapter}`,
    versets: [],
    fullChapter: false,
    offlineUnavailable: true,
    source: "offline"
  };
}
