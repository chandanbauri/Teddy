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

function createKokoroEngine(win, { onEngineStatus } = {}) {
  const AudioCtx = win.AudioContext || win.webkitAudioContext;
  if (!win.Worker || !AudioCtx) return null;

  let worker;
  try {
    worker = new win.Worker(new URL('./tts-worker.js', import.meta.url), {
      type: 'module',
    });
  } catch {
    onEngineStatus?.({ phase: 'fallback' });
    return null;
  }

  let ready = false;
  let failed = false;
  let nextId = 1;
  const pending = new Map();

  function rejectAll(reason) {
    for (const entry of pending.values()) {
      entry.reject(new Error(reason));
    }
    pending.clear();
  }

  worker.onmessage = (event) => {
    const msg = event.data || {};
    if (msg.type === 'progress') {
      if (!ready && !failed) {
        onEngineStatus?.({ phase: 'loading', percent: msg.percent ?? 0 });
      }
      return;
    }
    if (msg.type === 'ready') {
      ready = true;
      onEngineStatus?.({ phase: 'ready', percent: 100 });
      return;
    }
    if (msg.type === 'load-error') {
      failed = true;
      ready = false;
      onEngineStatus?.({ phase: 'fallback', message: msg.message });
      rejectAll(msg.message || 'Neural voice failed to load.');
      return;
    }
    if (msg.type === 'audio' && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      pending.delete(msg.id);
      entry.resolve({ samples: msg.samples, samplingRate: msg.samplingRate });
      return;
    }
    if (msg.type === 'error' && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      pending.delete(msg.id);
      entry.reject(new Error(msg.message || 'Neural synthesis failed.'));
    }
  };

  worker.onerror = () => {
    failed = true;
    ready = false;
    onEngineStatus?.({ phase: 'fallback' });
    rejectAll('Neural voice worker error.');
  };

  onEngineStatus?.({ phase: 'loading', percent: 0 });
  worker.postMessage({ type: 'load' });

  return {
    isReady: () => ready && !failed,
    synthesize(text) {
      if (failed) return Promise.reject(new Error('Neural engine unavailable.'));
      return new Promise((resolve, reject) => {
        const id = nextId;
        nextId += 1;
        pending.set(id, { resolve, reject });
        worker.postMessage({ type: 'generate', id, text, voice: 'af_bella', speed: 0.96 });
      });
    },
    dispose() {
      rejectAll('Disposed');
      worker.terminate();
    },
  };
}

/**
 * Coordinates SpeechRecognition (STT), 100% browser Kokoro neural TTS, and system TTS fallback.
 */
export function createSpeechController({
  win = window,
  lang = win.navigator?.language || 'en-US',
  speakDelayMs = 120,
  neuralEngine,
  onState,
  onTranscript,
  onSpeakStart,
  onWord,
  onError,
  onEngineStatus,
} = {}) {
  const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition || null;
  const synth = win.speechSynthesis || null;
  const Utterance = win.SpeechSynthesisUtterance || null;
  const AudioCtx = win.AudioContext || win.webkitAudioContext || null;

  const engine =
    neuralEngine !== undefined
      ? neuralEngine
      : createKokoroEngine(win, { onEngineStatus });

  let state = 'idle';
  let recognition = null;
  let activeUtterance = null;
  let activeSource = null;
  let audioCtx = null;
  let lipRafId = 0;
  let watchdogId = null;
  let speakTimerId = null;
  let speakToken = 0;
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

  function stopAudioPlayback() {
    if (lipRafId) {
      win.cancelAnimationFrame?.(lipRafId);
      lipRafId = 0;
    }
    if (activeSource) {
      const src = activeSource;
      activeSource = null;
      src.onended = null;
      try {
        src.stop();
        src.disconnect?.();
      } catch {
        // Ignore already-stopped AudioBufferSourceNode.
      }
    }
  }

  function unlockTTS() {
    if (!audioCtx && AudioCtx) {
      try {
        audioCtx = new AudioCtx();
      } catch {
        audioCtx = null;
      }
    }
    audioCtx?.resume?.().catch?.(() => {});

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
    speakToken += 1;
    clearTimers();
    stopAudioPlayback();
    activeUtterance = null;
    try {
      synth?.cancel?.();
    } catch {
      // Ignore browser cancel errors.
    }
    if (state === 'speaking' || state === 'generating') setState('idle');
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

  function speakWithSystemVoice(text, token) {
    if (token !== speakToken) return;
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
      if (activeUtterance === utterance) onWord?.(1, false);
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

  async function playNeuralSamples(samples, samplingRate, token) {
    if (token !== speakToken) return;
    if (!audioCtx && AudioCtx) audioCtx = new AudioCtx();
    if (!audioCtx) throw new Error('AudioContext unavailable.');
    await audioCtx.resume?.();
    if (token !== speakToken) return;

    const buffer = audioCtx.createBuffer(1, samples.length, samplingRate);
    buffer.getChannelData(0).set(samples);

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    // Slight +2.85 semitone lift turns af_bella into a natural childish voice.
    source.playbackRate.value = 1.18;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    const wave = new Uint8Array(analyser.fftSize);

    source.connect(analyser);
    analyser.connect(audioCtx.destination);
    activeSource = source;
    setState('speaking');

    const pumpAmplitude = () => {
      if (activeSource !== source || token !== speakToken) return;
      analyser.getByteTimeDomainData(wave);
      let sum = 0;
      for (let i = 0; i < wave.length; i += 1) {
        const v = (wave[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / wave.length);
      onWord?.(Math.min(1, rms * 4.2), true);
      lipRafId = win.requestAnimationFrame?.(pumpAmplitude) || 0;
    };

    source.onended = () => {
      if (activeSource !== source) return;
      stopAudioPlayback();
      if (token === speakToken) setState('idle');
    };

    source.start(0);
    pumpAmplitude();
  }

  async function speak(rawText) {
    unlockTTS();
    const text = normalizeTranscript(rawText);
    if (!text) {
      setState('idle');
      return;
    }

    stopSpeaking();
    const token = speakToken;
    onSpeakStart?.(text);

    if (engine?.isReady?.()) {
      setState('generating');
      try {
        const { samples, samplingRate } = await engine.synthesize(text);
        if (token !== speakToken) return;
        await playNeuralSamples(samples, samplingRate, token);
        return;
      } catch {
        if (token !== speakToken) return;
      }
    }

    speakWithSystemVoice(text, token);
  }

  function startListening() {
    unlockTTS();

    if (state === 'speaking' || state === 'generating') stopSpeaking();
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
        // Brief pause lets mobile browsers release mic audio routing before playback.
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
    else if (state === 'speaking' || state === 'generating') startListening();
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
    engine?.dispose?.();
    audioCtx?.close?.().catch?.(() => {});
    synth?.removeEventListener?.('voiceschanged', handleVoicesChanged);
  }

  return {
    isSTTSupported: Boolean(Recognition),
    isTTSSupported: Boolean((synth && Utterance) || AudioCtx),
    isNeuralReady: () => Boolean(engine?.isReady?.()),
    getState: () => state,
    unlockTTS,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    toggle,
    dispose,
  };
}
