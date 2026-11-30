const NATURAL_NEURAL_HINTS = [
  'online (natural)',
  'natural',
  'neural',
  'premium',
  'enhanced',
  'siri',
  'google us english',
  'google uk english female',
];
const NATURAL_CHILD_HINTS = ['ana', 'kid', 'child'];
const HUMAN_FEMALE_HINTS = [
  'ava',
  'zoe',
  'nicky',
  'allison',
  'samantha',
  'aria',
  'jenny',
  'zira',
  'karen',
  'moira',
  'tessa',
  'female',
];
const ROBOTIC_OR_DEEP_HINTS = [
  'male',
  'junior',
  'kathy',
  'flo',
  'sandy',
  'shelley',
  'grandma',
  'grandpa',
  'eddy',
  'reed',
  'rocko',
  'daniel',
  'alex',
  'fred',
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'cello',
  'deranged',
  'good news',
  'jester',
  'organ',
  'ralph',
  'superstar',
  'trinoids',
  'whisper',
  'zarvox',
  'wobble',
  'aaron',
  'rishi',
];

export function normalizeTranscript(text) {
  return String(text ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function pickChildishVoice(voices, preferredLang = 'en-US') {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const langBase = preferredLang.toLowerCase().split('-')[0];
  let best = null;
  let bestScore = -Infinity;

  for (const voice of voices) {
    const name = (voice.name || '').toLowerCase();
    const lang = (voice.lang || '').toLowerCase();
    let score = 0;

    if (lang === preferredLang.toLowerCase()) score += 120;
    else if (lang.startsWith(`${langBase}-`) || lang === langBase) score += 95;
    else if (lang.startsWith('en')) score += 45;

    if (NATURAL_NEURAL_HINTS.some((h) => name.includes(h))) score += 90;
    if (NATURAL_CHILD_HINTS.some((h) => name.includes(h))) score += 65;
    else if (HUMAN_FEMALE_HINTS.some((h) => name.includes(h))) score += 50;

    // Check 'male' carefully so 'female' is not penalized.
    const isFemale = name.includes('female');
    if (!isFemale && ROBOTIC_OR_DEEP_HINTS.some((h) => name.includes(h))) {
      score -= 80;
    }

    if (voice.default) score += 5;

    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return best;
}

/**
 * Coordinates SpeechRecognition (STT) and SpeechSynthesis (childish-voice TTS).
 */
export function createSpeechController({
  win = window,
  lang = win.navigator?.language || 'en-US',
  speakDelayMs = 120,
  onState,
  onTranscript,
  onSpeakStart,
  onWord,
  onError,
} = {}) {
  const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition || null;
  const synth = win.speechSynthesis || null;
  const Utterance = win.SpeechSynthesisUtterance || null;

  let state = 'idle';
  let recognition = null;
  let activeUtterance = null;
  let watchdogId = null;
  let speakTimerId = null;
  let ttsUnlocked = false;
  let cachedVoices = synth?.getVoices?.() || [];

  const handleVoicesChanged = () => {
    cachedVoices = synth?.getVoices?.() || [];
  };
  synth?.addEventListener?.('voiceschanged', handleVoicesChanged);

  function setState(next) {
    if (state === next) return;
    state = next;
    onState?.(next);
  }

  function clearTimers() {
    if (watchdogId !== null) {
      win.clearTimeout(watchdogId);
      watchdogId = null;
    }
    if (speakTimerId !== null) {
      win.clearTimeout(speakTimerId);
      speakTimerId = null;
    }
  }

  function unlockTTS() {
    if (ttsUnlocked || !synth || !Utterance) return;
    ttsUnlocked = true;
    try {
      const silent = new Utterance('');
      silent.volume = 0;
      silent.rate = 2;
      synth.speak(silent);
    } catch {
      // Ignore if browser rejects empty warmup utterance.
    }
  }

  function stopSpeaking() {
    clearTimers();
    activeUtterance = null;
    try {
      synth?.cancel?.();
    } catch {
      // Ignore browser cancel errors.
    }
    if (state === 'speaking') setState('idle');
  }

  function stopListening() {
    clearTimers();
    if (!recognition) {
      if (state === 'listening') setState('idle');
      return;
    }
    try {
      recognition.stop();
    } catch {
      recognition = null;
      if (state === 'listening') setState('idle');
    }
  }

  function speak(rawText) {
    const text = normalizeTranscript(rawText);
    if (!text) {
      setState('idle');
      return;
    }

    stopSpeaking();
    onSpeakStart?.(text);

    if (!synth || !Utterance) {
      setState('idle');
      onError?.('tts-unsupported', 'Voice playback is unavailable in this browser.');
      return;
    }

    const utterance = new Utterance(text);
    const voices = cachedVoices.length ? cachedVoices : synth.getVoices?.() || [];
    const voice = pickChildishVoice(voices, lang);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || lang;
    } else {
      utterance.lang = lang;
    }

    // Gentle youthful pitch so voices stay warm and human without robotic artifacts.
    const voiceName = (voice?.name || '').toLowerCase();
    const alreadyChild = NATURAL_CHILD_HINTS.some((h) => voiceName.includes(h));
    const isNeural = NATURAL_NEURAL_HINTS.some((h) => voiceName.includes(h));
    utterance.pitch = alreadyChild ? 1.08 : isNeural ? 1.24 : 1.28;
    utterance.rate = 1.04;
    utterance.volume = 1;

    activeUtterance = utterance;
    setState('speaking');

    const finish = () => {
      if (activeUtterance !== utterance) return;
      activeUtterance = null;
      clearTimers();
      setState('idle');
    };

    utterance.onend = finish;
    utterance.onerror = finish;
    utterance.onboundary = () => {
      if (activeUtterance === utterance) onWord?.();
    };

    const maxWaitMs = Math.max(4500, text.length * 140 + 2500);
    watchdogId = win.setTimeout(finish, maxWaitMs);

    try {
      synth.speak(utterance);
    } catch {
      finish();
      onError?.('tts-failed', 'Could not play voice output.');
    }
  }

  function startListening() {
    unlockTTS();

    if (state === 'speaking') stopSpeaking();
    if (state === 'listening') {
      stopListening();
      return;
    }
    if (!Recognition) {
      onError?.(
        'stt-unsupported',
        'Voice input is not supported in this browser. Type below instead!',
      );
      return;
    }

    clearTimers();
    const rec = new Recognition();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let latestTranscript = '';
    let settledByError = false;
    recognition = rec;
    setState('listening');

    rec.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript || '';
        if (res?.isFinal) finalText += ` ${piece}`;
        else interimText += ` ${piece}`;
      }
      latestTranscript = normalizeTranscript(`${finalText} ${interimText}`);
      if (latestTranscript) {
        onTranscript?.(latestTranscript, { isFinal: Boolean(finalText.trim()) });
      }
    };

    rec.onerror = (event) => {
      settledByError = true;
      if (recognition === rec) recognition = null;
      setState('idle');

      const code = event?.error || 'unknown';
      if (code === 'aborted') return;
      if (code === 'no-speech') {
        onError?.('no-speech', "I didn't catch that — tap the mic and try again!");
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        onError?.(
          'not-allowed',
          'Microphone permission is blocked. Allow mic access or type below!',
        );
      } else {
        onError?.(code, 'Listening stopped unexpectedly — try again or type below.');
      }
    };

    rec.onend = () => {
      if (recognition === rec) recognition = null;
      if (settledByError) return;

      if (latestTranscript) {
        // Brief pause lets mobile browsers release mic audio routing before TTS speaks.
        speakTimerId = win.setTimeout(() => speak(latestTranscript), speakDelayMs);
      } else {
        setState('idle');
      }
    };

    try {
      rec.start();
    } catch {
      recognition = null;
      setState('idle');
      onError?.('start-failed', 'Could not start microphone. Please try again.');
    }
  }

  function toggle() {
    if (state === 'listening') stopListening();
    else if (state === 'speaking') startListening();
    else startListening();
  }

  function dispose() {
    clearTimers();
    if (recognition) {
      try {
        recognition.abort();
      } catch {
        // Ignore cleanup errors.
      }
      recognition = null;
    }
    stopSpeaking();
    synth?.removeEventListener?.('voiceschanged', handleVoicesChanged);
  }

  return {
    isSTTSupported: Boolean(Recognition),
    isTTSSupported: Boolean(synth && Utterance),
    getState: () => state,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    toggle,
    dispose,
  };
}
