// Neural server TTS (/api/tts) + Browser Web Speech API (SpeechRecognition & fallback TTS) + Web Audio chimes.
const Speech = (() => {
  const RecognitionCtor =
    window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let activeRecognition = null;
  let activeAudio = null;
  let audioCtx = null;
  let cachedVoices = [];

  const INDIAN_FEMALE_HINTS = [
    "neerja",
    "swara",
    "sapna",
    "pallavi",
    "heera",
    "veena",
    "lekha",
    "kanya",
    "aditi",
    "ananya",
    "kavya",
    "shruti",
    "kalpana",
    "priya",
    "meera",
  ];

  const MALE_VOICE_HINTS = [
    "ravi",
    "prabhat",
    "madhur",
    "gagan",
    "valluvar",
    "rishi",
    "david",
    "mark",
    "george",
    "daniel",
  ];

  const INDIAN_VOICE_HINTS = [
    ...INDIAN_FEMALE_HINTS,
    "india",
    "indian",
    "kannada",
    "hindi",
    "tamil",
    "ಕನ್ನಡ",
    "हिन्दी",
    "தமிழ்",
  ];

  function refreshVoices() {
    if (!isSynthesisSupported()) return [];
    const list = window.speechSynthesis.getVoices();
    if (list && list.length) cachedVoices = list;
    return cachedVoices;
  }

  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
  }

  function isRecognitionSupported() {
    return Boolean(RecognitionCtor);
  }

  function isSynthesisSupported() {
    return "speechSynthesis" in window;
  }

  function stopSpeaking() {
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch (_) {}
      activeAudio = null;
    }
    if (isSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function ensureVoicesLoaded() {
    const current = refreshVoices();
    if (current.length) return Promise.resolve(current);
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve(refreshVoices());
      };
      window.speechSynthesis.addEventListener?.("voiceschanged", finish, { once: true });
      setTimeout(finish, 260);
    });
  }

  function scoreVoice(v) {
    const name = (v.name || "").toLowerCase();
    let score = 0;
    if (name.includes("natural") || name.includes("online") || name.includes("google")) score += 5;
    if (INDIAN_FEMALE_HINTS.some((h) => name.includes(h))) score += 8;
    if (MALE_VOICE_HINTS.some((h) => name.includes(h))) score -= 6;
    if (name.includes("microsoft")) score += 2;
    if (INDIAN_VOICE_HINTS.some((h) => name.includes(h))) score += 3;
    if (!v.localService) score += 2;
    return score;
  }

  function pickIndianVoice(langCode = "en-IN", voicesList = null) {
    const voices = voicesList && voicesList.length ? voicesList : refreshVoices();
    if (!voices.length) return { voice: null, isNative: false, isIndian: false };

    const target = langCode.toLowerCase();
    const prefix = target.split("-")[0];

    const exactMatches = voices
      .filter((v) => v.lang.toLowerCase() === target)
      .sort((a, b) => scoreVoice(b) - scoreVoice(a));
    if (exactMatches.length) {
      return { voice: exactMatches[0], isNative: true, isIndian: true };
    }

    if (prefix !== "en") {
      const prefixMatches = voices
        .filter((v) => v.lang.toLowerCase().startsWith(prefix))
        .sort((a, b) => scoreVoice(b) - scoreVoice(a));
      if (prefixMatches.length) {
        return { voice: prefixMatches[0], isNative: true, isIndian: true };
      }
    }

    const indianFallback = voices
      .filter((v) => {
        const l = v.lang.toLowerCase();
        const n = (v.name || "").toLowerCase();
        return (
          l === "en-in" ||
          l.endsWith("-in") ||
          INDIAN_VOICE_HINTS.some((h) => n.includes(h))
        );
      })
      .sort((a, b) => {
        const aEnIn = a.lang.toLowerCase() === "en-in" ? 10 : 0;
        const bEnIn = b.lang.toLowerCase() === "en-in" ? 10 : 0;
        return bEnIn + scoreVoice(b) - (aEnIn + scoreVoice(a));
      });
    if (indianFallback.length) {
      return { voice: indianFallback[0], isNative: false, isIndian: true };
    }

    const nonBritish = voices.find(
      (v) =>
        !v.lang.toLowerCase().includes("gb") &&
        !(v.name || "").toLowerCase().includes("united kingdom") &&
        !(v.name || "").toLowerCase().includes("uk ")
    );
    return {
      voice: nonBritish || voices[0],
      isNative: false,
      isIndian: false,
    };
  }

  function stopListening() {
    if (activeRecognition) {
      try {
        activeRecognition.stop();
      } catch (_) {}
      activeRecognition = null;
    }
  }

  function startListening({ langCode, onInterim, onResult, onError, onEnd }) {
    if (!RecognitionCtor) {
      onError?.("Voice recognition is not supported in this browser. Try Chrome or Edge, or use the quick speech chips / text box below.");
      return null;
    }
    stopListening();
    stopSpeaking();
    const rec = new RecognitionCtor();
    rec.lang = langCode || "en-IN";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    let deliveredFinal = false;

    rec.onresult = (event) => {
      let interim = "";
      let finalText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText += transcript + " ";
        } else {
          interim += transcript;
        }
      }
      if (interim.trim()) {
        onInterim?.(interim.trim());
      }
      if (finalText.trim()) {
        deliveredFinal = true;
        onResult?.(finalText.trim());
      }
    };

    rec.onerror = (event) => {
      const code = event.error || "unknown";
      const messages = {
        "not-allowed": "Microphone permission denied. Please allow mic access or type/tap your answer.",
        "no-speech": "No speech detected. Tap the mic and speak clearly, or tap a sample phrase.",
        "audio-capture": "No microphone found on this device. You can tap a sample phrase or type below.",
        network: "Speech service needs network access in this browser. Try typing or tapping below.",
        aborted: "",
      };
      const msg = messages[code] ?? `Mic error (${code}). You can type or tap your answer instead.`;
      if (msg) onError?.(msg);
    };

    rec.onend = () => {
      activeRecognition = null;
      onEnd?.(deliveredFinal);
    };

    try {
      activeRecognition = rec;
      rec.start();
      return rec;
    } catch (err) {
      activeRecognition = null;
      onError?.("Could not start microphone: " + err.message);
      return null;
    }
  }

  async function tryNeuralTTS(langId, nativeText, slow = false) {
    if (!nativeText) return false;
    try {
      const base = typeof API_BASE_URL !== "undefined" ? API_BASE_URL : "";
      const url = `${base}/api/tts?lang=${encodeURIComponent(langId)}&text=${encodeURIComponent(nativeText)}${slow ? "&slow=true" : ""}`;
      const res = await fetch(url);
      if (!res.ok) return false;
      const blob = await res.blob();
      if (!blob || blob.size === 0) return false;
      const objUrl = URL.createObjectURL(blob);
      const audio = new Audio(objUrl);
      activeAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(objUrl);
        if (activeAudio === audio) activeAudio = null;
      };
      audio.onerror = () => {
        URL.revokeObjectURL(objUrl);
        if (activeAudio === audio) activeAudio = null;
      };
      await audio.play();
      return true;
    } catch (_) {
      return false;
    }
  }

  async function speakSmart({ nativeText, phoneticText, langCode = "en-IN", langId = "", slow = false }) {
    stopSpeaking();
    const resolvedLangId = langId || (langCode ? langCode.split("-")[0].toLowerCase() : "en");

    // 1. Prefer genuine fluent neural Indian audio served by the backend (/api/tts)
    const playedNeural = await tryNeuralTTS(resolvedLangId, nativeText || phoneticText, slow);
    if (playedNeural) {
      return {
        ok: true,
        isNative: true,
        isIndian: true,
        voiceName: `Neural ${resolvedLangId.toUpperCase()}`,
      };
    }

    // 2. Fallback to browser SpeechSynthesis (prioritizing Indian voices)
    if (!isSynthesisSupported()) return { ok: false, reason: "unsupported" };
    const voices = await ensureVoicesLoaded();
    const picked = pickIndianVoice(langCode, voices);

    const textToSpeak =
      picked.isNative && nativeText
        ? nativeText
        : phoneticText || nativeText || "";
    if (!textToSpeak) return { ok: false, reason: "empty" };

    try {
      const utter = new SpeechSynthesisUtterance(textToSpeak);
      if (picked.voice) {
        utter.voice = picked.voice;
        utter.lang = picked.voice.lang;
      } else {
        utter.lang = picked.isNative ? langCode : "en-IN";
      }
      utter.rate = slow ? 0.72 : picked.isNative ? 0.94 : 0.88;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
      return {
        ok: true,
        isNative: picked.isNative,
        isIndian: picked.isIndian,
        voiceName: picked.voice ? `${picked.voice.name} (${picked.voice.lang})` : "Default",
      };
    } catch (_) {
      return { ok: false, reason: "error" };
    }
  }

  function speakText(text, langCode = "en-IN") {
    return speakSmart({ nativeText: text, phoneticText: text, langCode });
  }

  function playChime(correct) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const notes = correct ? [523.25, 659.25, 783.99] : [330, 261.63];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = correct ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.001, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.24);
      });
    } catch (_) {}
  }

  return {
    isRecognitionSupported,
    isSynthesisSupported,
    startListening,
    stopListening,
    stopSpeaking,
    speakSmart,
    speakText,
    playChime,
  };
})();
