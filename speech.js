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

const MAX_CACHE_ENTRIES = 16;
const MAX_CACHED_SAMPLES = 240000;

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

function mergeSampleChunks(chunks) {
  if (chunks.length === 1) return chunks[0];
  let totalLength = 0;
  for (const c of chunks) totalLength += c.length;
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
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
  const audioCache = new Map();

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
    if (msg.type === 'chunk' && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      entry.chunks.push(msg.samples);
      entry.samplingRate = msg.samplingRate;
      entry.onChunk?.({ samples: msg.samples, samplingRate: msg.samplingRate });
      return;
    }
    if (msg.type === 'done' && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      pending.delete(msg.id);
      if (entry.chunks.length > 0) {
        const merged = mergeSampleChunks(entry.chunks);
        if (merged.length <= MAX_CACHED_SAMPLES) {
          if (audioCache.size >= MAX_CACHE_ENTRIES) {
            audioCache.delete(audioCache.keys().next().value);
          }
          audioCache.set(entry.cacheKey, {
            samples: merged,
            samplingRate: entry.samplingRate,
          });
        }
      }
      entry.resolve();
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
    synthesizeStream(text, { onChunk } = {}) {
      if (failed) return Promise.reject(new Error('Neural engine unavailable.'));
      const cacheKey = text.toLowerCase();
      if (audioCache.has(cacheKey)) {
        onChunk?.(audioCache.get(cacheKey));
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        const id = nextId;
        nextId += 1;
        pending.set(id, {
          resolve,
          reject,
          onChunk,
          cacheKey,
          chunks: [],
          samplingRate: 24000,
        });
        worker.postMessage({ type: 'generate', id, text, voice: 'af_bella', speed: 0.96 });
      });
    },
    cancelAll() {
      for (const id of pending.keys()) {
        worker.postMessage({ type: 'cancel', id });
      }
      rejectAll('Cancelled');
    },
    dispose() {
      rejectAll('Disposed');
      audioCache.clear();
      worker.terminate();
    },
  };
}

/**
 * Coordinates fast-cutoff SpeechRecognition (STT), streaming Kokoro neural TTS, and system TTS fallback.
 */
export function createSpeechController({
  win = window,
  lang = win.navigator?.language || 'en-US',
  speakDelayMs = 60,
  silenceStopMs = 950,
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
  let activeRequestStop = null;
  let activeUtterance = null;
  const activeSources = new Set();
  let audioCtx = null;
  let lipRafId = 0;
  let watchdogId = null;
  let speakTimerId = null;
  let silenceTimerId = null;
  let forceEndTimerId = null;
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

  function clearListenTimers() {
    if (silenceTimerId !== null) {
      win.clearTimeout(silenceTimerId);
      silenceTimerId = null;
    }
    if (forceEndTimerId !== null) {
      win.clearTimeout(forceEndTimerId);
      forceEndTimerId = null;
    }
  }

  function clearTimers() {
    clearListenTimers();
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
    for (const src of activeSources) {
      src.onended = null;
      try {
        src.stop();
        src.disconnect?.();
      } catch {
        // Ignore already-stopped AudioBufferSourceNode.
      }
    }
    activeSources.clear();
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
    engine?.cancelAll?.();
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
    clearListenTimers();
    if (activeRequestStop) {
      activeRequestStop();
      return;
    }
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

  async function playNeuralSpeech(text, token) {
    if (!audioCtx && AudioCtx) audioCtx = new AudioCtx();
    if (!audioCtx) throw new Error('AudioContext unavailable.');
    await audioCtx.resume?.();
    if (token !== speakToken) return;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.connect(audioCtx.destination);
    const wave = new Uint8Array(analyser.fftSize);

    let nextStartTime = 0;
    let streamDone = false;
    let startedAny = false;

    const pumpAmplitude = () => {
      if (activeSources.size === 0 || token !== speakToken) return;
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

    const finishIfDone = () => {
      if (streamDone && activeSources.size === 0 && token === speakToken) {
        stopAudioPlayback();
        setState('idle');
      }
    };

    const scheduleChunk = ({ samples, samplingRate }) => {
      if (token !== speakToken || !samples?.length) return;
      const buffer = audioCtx.createBuffer(1, samples.length, samplingRate);
      buffer.getChannelData(0).set(samples);

      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      // Slight +2.85 semitone lift turns af_bella into a natural childish voice.
      source.playbackRate.value = 1.18;
      source.connect(analyser);

      const now = audioCtx.currentTime ?? 0;
      const startAt = Math.max(now, nextStartTime);
      const duration = buffer.duration ?? samples.length / samplingRate;
      nextStartTime = startAt + duration / 1.18;

      activeSources.add(source);
      source.onended = () => {
        activeSources.delete(source);
        finishIfDone();
      };

      if (!startedAny) {
        startedAny = true;
        setState('speaking');
      }
      source.start(startAt);
      if (!lipRafId) pumpAmplitude();
    };

    if (typeof engine.synthesizeStream === 'function') {
      await engine.synthesizeStream(text, { onChunk: scheduleChunk });
    } else {
      const result = await engine.synthesize(text);
      scheduleChunk(result);
    }

    if (!startedAny && token === speakToken) {
      throw new Error('No audio chunks synthesized.');
    }
    streamDone = true;
    finishIfDone();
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
        await playNeuralSpeech(text, token);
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
    let settled = false;
    let stopRequested = false;
    recognition = rec;
    setState('listening');

    const settleWithSpeech = () => {
      if (settled) return;
      settled = true;
      clearListenTimers();
      if (recognition === rec) {
        recognition = null;
        activeRequestStop = null;
      }

      if (latestTranscript) {
        // Kokoro worker synthesis has zero mic conflict; system TTS pauses briefly for mobile routing.
        const delay = engine?.isReady?.() ? 0 : speakDelayMs;
        speakTimerId = win.setTimeout(() => speak(latestTranscript), delay);
      } else {
        setState('idle');
      }
    };

    const requestStop = () => {
      if (settled || stopRequested) return;
      stopRequested = true;
      clearListenTimers();
      try {
        rec.stop();
      } catch {
        settleWithSpeech();
        return;
      }
      // Guard against browsers that hang after rec.stop() without firing onend.
      if (!settled) {
        forceEndTimerId = win.setTimeout(() => {
          try {
            rec.abort?.();
          } catch {
            // Ignore abort errors.
          }
          settleWithSpeech();
        }, 350);
      }
    };
    activeRequestStop = requestStop;

    rec.onresult = (event) => {
      if (settled) return;
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript || '';
        if (res?.isFinal) finalText += ` ${piece}`;
        else interimText += ` ${piece}`;
      }
      latestTranscript = normalizeTranscript(`${finalText} ${interimText}`);
      if (!latestTranscript) return;

      const isFinal = Boolean(finalText.trim());
      onTranscript?.(latestTranscript, { isFinal });

      if (isFinal) {
        requestStop();
      } else {
        if (silenceTimerId !== null) win.clearTimeout(silenceTimerId);
        silenceTimerId = win.setTimeout(requestStop, silenceStopMs);
      }
    };

    rec.onerror = (event) => {
      if (settled) return;
      settled = true;
      clearListenTimers();
      if (recognition === rec) {
        recognition = null;
        activeRequestStop = null;
      }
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
      settleWithSpeech();
    };

    try {
      rec.start();
    } catch {
      settled = true;
      clearListenTimers();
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
