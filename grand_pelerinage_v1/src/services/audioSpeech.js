// Assistant vocal pour l'écoute paisible de la Parole et retours haptiques
import { loadAccessibilityPrefs } from "./accessibilitySettings.js";

function isSoundEnabled() {
  return loadAccessibilityPrefs().soundEnabled !== false;
}

function isHapticEnabled() {
  return loadAccessibilityPrefs().hapticEnabled !== false;
}

let cachedVoices = [];
let speechCancelled = false;
let pendingSpeechTimer = null;
const voicesListeners = new Set();

function refreshVoicesList() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const live = window.speechSynthesis.getVoices?.() || [];
  if (live.length > 0) cachedVoices = live;
  return cachedVoices;
}

/**
 * Score qualitatif d'une voix française pour privilégier les voix naturelles/neurales
 * (Google français, Microsoft Neural Denise/Henri, Apple Amélie/Thomas/Audrey)
 * plutôt que les voix robotiques (eSpeak / synthétiques basiques).
 */
export function scoreFrenchVoice(voice) {
  if (!voice) return -1;
  const lang = String(voice.lang || "").toLowerCase();
  if (!lang.startsWith("fr")) return -1;
  const name = String(voice.name || "").toLowerCase();
  let score = lang === "fr-fr" ? 40 : 25;
  if (/natural|neural|online|wavenet|studio|enhanced|premium/.test(name)) score += 60;
  if (/google|microsoft|denise|henri|am[eé]lie|thomas|audrey|aur[eé]lie|marie|celine|vivienne|alain/.test(name)) score += 35;
  if (/espeak|festival|mbrola|default/.test(name)) score -= 25;
  if (voice.localService === false) score += 10; // Voix cloud haute qualité
  return score;
}

/**
 * Liste les voix françaises disponibles sur l'appareil, triées de la plus naturelle à la plus simple.
 */
export function getAvailableFrenchVoices() {
  const list = refreshVoicesList();
  const fr = list.filter((v) => String(v?.lang || "").toLowerCase().startsWith("fr"));
  return fr
    .map((v) => ({
      voiceURI: v.voiceURI || v.name,
      name: v.name || "Voix française",
      lang: v.lang || "fr-FR",
      score: scoreFrenchVoice(v),
      raw: v
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function subscribeVoicesChanged(callback) {
  if (typeof callback !== "function") return () => {};
  voicesListeners.add(callback);
  return () => voicesListeners.delete(callback);
}

function resolveFrenchVoice(preferredVoiceURI = "") {
  const prefs = loadAccessibilityPrefs();
  const targetURI = preferredVoiceURI || prefs.voiceURI || "";
  const frVoices = getAvailableFrenchVoices();
  if (targetURI) {
    const exact = frVoices.find((v) => v.voiceURI === targetURI || v.name === targetURI);
    if (exact) return exact.raw;
  }
  return frVoices[0]?.raw || null;
}

export function getEffectiveVoiceRate(overrideRate = null) {
  const raw = overrideRate !== null && overrideRate !== undefined
    ? Number(overrideRate)
    : Number(loadAccessibilityPrefs().voiceRate);
  if (!Number.isFinite(raw)) return 0.92;
  return Math.min(1.4, Math.max(0.65, Math.round(raw * 100) / 100));
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  refreshVoicesList();
  const handleVoicesChanged = () => {
    refreshVoicesList();
    voicesListeners.forEach((cb) => {
      try {
        cb(getAvailableFrenchVoices());
      } catch {}
    });
  };
  if (typeof window.speechSynthesis.addEventListener === "function") {
    window.speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);
  } else {
    window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
  }
}

function sanitizeTextForSpeech(text = "") {
  return String(text || "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/[«»*#•✦✧→←]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoSpeechChunks(cleanText, maxLen = 175) {
  if (cleanText.length <= maxLen) return [cleanText];
  const sentences = cleanText.split(/(?<=[.!?;:])\s+/).filter(Boolean);
  const chunks = [];
  let current = "";
  for (const s of sentences) {
    if ((current + " " + s).trim().length <= maxLen) {
      current = (current + " " + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        for (let i = 0; i < s.length; i += maxLen) {
          chunks.push(s.slice(i, i + maxLen).trim());
        }
        current = "";
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [cleanText];
}

/**
 * Construit un texte vocal naturel et complet pour une étape d'exercice
 * (question + propositions A, B, C, D / mots / citations / paires) afin que
 * les utilisateurs ne sachant pas lire puissent jouer en autonomie.
 */
export function buildExerciseSpeechText(stage, { qcmOptions = [], clozeOptions = [], bankWords = [], whosaidSpeakers = [], pairsRight = [] } = {}) {
  if (!stage) return "";
  const parts = [];
  if (stage.titre) parts.push(`${stage.titre}.`);
  if (stage.consigne) parts.push(stage.consigne);

  if (stage.type === "qcm") {
    const opts = qcmOptions.length > 0 ? qcmOptions : (stage.options || []);
    if (opts.length > 0) {
      parts.push("Voici les propositions :");
      opts.forEach((opt, idx) => {
        const letter = String.fromCharCode(65 + idx);
        parts.push(`Option ${letter} : ${opt.text}.`);
      });
    }
  } else if (stage.type === "order") {
    const words = bankWords.length > 0 ? bankWords : (stage.motsBanque || []);
    if (words.length > 0) {
      parts.push(`Mots à placer dans l'ordre : ${words.join(", ")}.`);
    }
  } else if (stage.type === "cloze") {
    if (stage.phraseAvant || stage.phraseApres) {
      parts.push(`Phrase à compléter : ${stage.phraseAvant || ""} mot manquant ${stage.phraseApres || ""}.`);
    }
    const opts = clozeOptions.length > 0 ? clozeOptions : (stage.options || []);
    if (opts.length > 0) {
      parts.push(`Choix possibles : ${opts.join(", ")}.`);
    }
  } else if (stage.type === "truefalse") {
    parts.push("Choisissez Vrai ou Faux.");
  } else if (stage.type === "whosaid") {
    if (stage.quote) parts.push(`Citation : ${stage.quote}.`);
    parts.push("Qui a prononcé cette parole ?");
    const speakers = whosaidSpeakers.length > 0 ? whosaidSpeakers : (stage.speakers || []);
    if (speakers.length > 0) {
      const names = speakers.map((sp) => (typeof sp === "string" ? sp : sp.nom)).filter(Boolean);
      parts.push(`Propositions : ${names.join(", ")}.`);
    }
  } else if (stage.type === "pairs") {
    const pairs = stage.pairs || [];
    if (pairs.length > 0) {
      parts.push("Reliez chaque élément de gauche à sa correspondance à droite.");
      parts.push(`À gauche : ${pairs.map((p, i) => `${i + 1}, ${p.left}`).join(". ")}.`);
      const rights = pairsRight.length > 0 ? pairsRight.map((r) => r.text) : pairs.map((p) => p.right);
      parts.push(`À droite : ${rights.map((txt, i) => `${String.fromCharCode(65 + i)}, ${txt}`).join(". ")}.`);
    }
  }

  return parts.join(" ");
}

let activeHtmlAudio = null;
let speechWatchdogTimer = null;

function stopHtmlAudio() {
  if (speechWatchdogTimer) {
    clearTimeout(speechWatchdogTimer);
    speechWatchdogTimer = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.onplay = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.src = "";
    } catch {}
    activeHtmlAudio = null;
  }
}

function playCloudTtsChunks(chunks, rate, onStart, onEnd) {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    if (onEnd) onEnd();
    return false;
  }
  let startedNotified = false;
  const playIdx = (idx) => {
    if (speechCancelled || idx >= chunks.length) {
      stopHtmlAudio();
      if (onEnd) onEnd();
      return;
    }
    const audio = new Audio(`/api/tts?q=${encodeURIComponent(chunks[idx])}`);
    activeHtmlAudio = audio;
    audio.playbackRate = rate;
    audio.onplay = () => {
      if (!startedNotified && onStart) {
        startedNotified = true;
        onStart();
      }
    };
    audio.onended = () => {
      if (!speechCancelled && idx + 1 < chunks.length) {
        playIdx(idx + 1);
      } else {
        stopHtmlAudio();
        if (onEnd) onEnd();
      }
    };
    audio.onerror = () => {
      stopHtmlAudio();
      if (onEnd) onEnd();
    };
    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        stopHtmlAudio();
        if (onEnd) onEnd();
      });
    }
  };
  playIdx(0);
  return true;
}

export function playSpeech(text, onStart, onEnd, options = {}) {
  const forceAllow = Boolean(options?.force);
  if (!forceAllow && !isSoundEnabled()) {
    return false;
  }
  if (typeof window === "undefined") {
    return false;
  }

  try {
    if (pendingSpeechTimer) {
      clearTimeout(pendingSpeechTimer);
      pendingSpeechTimer = null;
    }
    stopHtmlAudio();
    speechCancelled = false;
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch {}
    }

    const cleanText = sanitizeTextForSpeech(text);
    if (!cleanText) return false;

    const chunks = splitIntoSpeechChunks(cleanText, 175);
    const prefs = loadAccessibilityPrefs();
    const chosenVoiceURI = options?.voiceURI || prefs.voiceURI || "";
    const rate = getEffectiveVoiceRate(options?.rate);
    const frVoice = chosenVoiceURI === "cloud-fr-hd" ? null : resolveFrenchVoice(chosenVoiceURI);
    const frVoiceScore = frVoice ? scoreFrenchVoice(frVoice) : -1;
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine !== false;
    const hasNativeTts = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

    // Priorité à la Voix HD en ligne (/api/tts) si demandée OU si aucune voix française naturelle locale n'est présente (ex. Linux / Brave)
    const shouldUseCloudFirst =
      isOnline &&
      (chosenVoiceURI === "cloud-fr-hd" ||
        !hasNativeTts ||
        (!chosenVoiceURI && frVoiceScore < 55));

    if (shouldUseCloudFirst) {
      return playCloudTtsChunks(chunks, rate, onStart, onEnd);
    }

    if (!hasNativeTts) {
      return false;
    }

    const speakChunk = (idx) => {
      if (speechCancelled || idx >= chunks.length) {
        if (onEnd) onEnd();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      if (frVoice) {
        utterance.voice = frVoice;
        utterance.lang = frVoice.lang || "fr-FR";
      } else {
        utterance.lang = "fr-FR";
      }
      utterance.rate = rate;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      let chunkStarted = false;
      utterance.onstart = () => {
        chunkStarted = true;
        if (speechWatchdogTimer) {
          clearTimeout(speechWatchdogTimer);
          speechWatchdogTimer = null;
        }
        if (idx === 0 && onStart) onStart();
      };
      utterance.onend = () => {
        if (speechWatchdogTimer) {
          clearTimeout(speechWatchdogTimer);
          speechWatchdogTimer = null;
        }
        if (!speechCancelled && idx + 1 < chunks.length) {
          speakChunk(idx + 1);
        } else if (onEnd) {
          onEnd();
        }
      };
      utterance.onerror = (ev) => {
        if (speechWatchdogTimer) {
          clearTimeout(speechWatchdogTimer);
          speechWatchdogTimer = null;
        }
        if (ev?.error === "interrupted" || ev?.error === "canceled") return;
        if (idx === 0 && !chunkStarted && isOnline) {
          playCloudTtsChunks(chunks, rate, onStart, onEnd);
          return;
        }
        if (onEnd) onEnd();
      };

      // Watchdog anti-silence (Chrome/Brave/Linux) : si la voix locale ne démarre pas sous 1.1s, bascule sur /api/tts HD
      if (idx === 0 && isOnline) {
        speechWatchdogTimer = setTimeout(() => {
          speechWatchdogTimer = null;
          if (!speechCancelled && !chunkStarted) {
            try {
              window.speechSynthesis.cancel();
            } catch {}
            playCloudTtsChunks(chunks, rate, onStart, onEnd);
          }
        }, 1100);
      }

      window.speechSynthesis.speak(utterance);
    };

    pendingSpeechTimer = setTimeout(() => {
      pendingSpeechTimer = null;
      if (!speechCancelled) {
        speakChunk(0);
      }
    }, 35);

    return true;
  } catch (e) {
    console.warn("Synthèse vocale indisponible :", e);
    return false;
  }
}

export function stopSpeech() {
  speechCancelled = true;
  if (pendingSpeechTimer) {
    clearTimeout(pendingSpeechTimer);
    pendingSpeechTimer = null;
  }
  stopHtmlAudio();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

// Sécurité globale : arrête immédiatement le lecteur audio si le joueur change de vue, quitte ou masque la page
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => stopSpeech());
  window.addEventListener("hashchange", () => stopSpeech());
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopSpeech();
    });
  }
}

export function triggerHaptic(pattern = [20, 40, 20]) {
  if (!isHapticEnabled()) return;
  if (typeof window !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
}

// Synthétiseur harmonique Web Audio API pour les victoires et méditations
let audioCtx = null;

function getAudioContext() {
  if (!isSoundEnabled()) return null;
  if (typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Carillon céleste doux (arpège harpe C5 - E5 - G5 - C6) pour validation réussie
export function playDivineChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99, 1046.5]; // Do5, Mi5, Sol5, Do6
  const now = ctx.currentTime;

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.08);

    gain.gain.setValueAtTime(0, now + idx * 0.08);
    gain.gain.linearRampToValueAtTime(0.15, now + idx * 0.08 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.6);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.08);
    osc.stop(now + idx * 0.08 + 0.65);
  });
}

// Accord de paix chaleureux (Fa4 - La4 - Do5) pour fin de lecture ou carnet
export function playPeaceTone() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [349.23, 440.0, 523.25]; // Fa4, La4, Do5
  const now = ctx.currentTime;

  notes.forEach((freq) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 1.25);
  });
}

// Carillon cristallin pour connexion réussie d'une paire (Mi5 -> La5 -> Do6)
export function playPairSuccessChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [659.25, 880.0, 1046.5];
  const now = ctx.currentTime;

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.06);

    gain.gain.setValueAtTime(0, now + idx * 0.06);
    gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.06 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.06);
    osc.stop(now + idx * 0.06 + 0.5);
  });
}

// Fanfare céleste triomphale pour promotion de ligue (Do4 - Sol4 - Do5 - Mi5 - Sol5)
export function playLeagueFanfare() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [
    { freq: 261.63, delay: 0, dur: 0.35 },    // Do4
    { freq: 392.00, delay: 0.08, dur: 0.35 }, // Sol4
    { freq: 523.25, delay: 0.16, dur: 0.45 }, // Do5
    { freq: 659.25, delay: 0.26, dur: 0.5 },  // Mi5
    { freq: 783.99, delay: 0.38, dur: 0.9 },  // Sol5
    { freq: 1046.5, delay: 0.38, dur: 0.9 }   // Do6 (octave éclatante)
  ];
  const now = ctx.currentTime;

  notes.forEach(({ freq, delay, dur }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + delay);

    gain.gain.setValueAtTime(0, now + delay);
    gain.gain.linearRampToValueAtTime(0.15, now + delay + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.05);
  });
}

// Son d'illumination sacrée pour la restauration d'une lampe dans la boutique (329Hz -> 587Hz)
export function playLampRestoreSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(329.63, now); // Mi4
  osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.35); // Ré5
  osc.frequency.exponentialRampToValueAtTime(880.00, now + 0.6); // La5

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.9);
}

// Tonalité douce de méditation en cas d'erreur (jamais agressive, invite au calme)
export function playErrorGentleTone() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [311.13, 261.63]; // Mib4 -> Do4
  const now = ctx.currentTime;

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.12);

    gain.gain.setValueAtTime(0, now + idx * 0.12);
    gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.12 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.12);
    osc.stop(now + idx * 0.12 + 0.45);
  });
}

export function speakFrench(text, options = {}) {
  return playSpeech(text, options?.onStart, options?.onEnd, options);
}

export function playSfx(type = "tap") {
  if (type === "victory") return playDivineChime();
  if (type === "error") return playErrorGentleTone();
  if (type === "tap") return playPairSuccessChime();
  return playPeaceTone();
}
