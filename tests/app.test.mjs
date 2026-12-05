import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeTranscript,
  pickChildishVoice,
  createSpeechController,
} from '../speech.js';
import {
  createActionSchedule,
  getStageLayout,
  toggleCharacterSelection,
  isLoveRevealUnlocked,
  REVEAL_TIMESTAMP_MS,
  EAT_INTERVAL_SECONDS,
  EAT_DURATION_SECONDS,
  WAG_DURATION_SECONDS,
} from '../motion.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('normalizeTranscript collapses extra whitespace', () => {
  assert.equal(normalizeTranscript('  hello   pink   teddy  '), 'hello pink teddy');
  assert.equal(normalizeTranscript('   '), '');
});

test('pickChildishVoice prefers neural/human voices over robotic Junior or male voices', () => {
  const macVoices = [
    { name: 'Junior', lang: 'en-US', default: false },
    { name: 'Daniel', lang: 'en-GB', default: true },
    { name: 'Samantha', lang: 'en-US', default: false },
    { name: 'Google US English', lang: 'en-US', default: false },
  ];
  assert.equal(pickChildishVoice(macVoices, 'en-US').name, 'Google US English');

  const safariVoices = [
    { name: 'Junior', lang: 'en-US', default: false },
    { name: 'Samantha', lang: 'en-US', default: false },
  ];
  assert.equal(pickChildishVoice(safariVoices, 'en-US').name, 'Samantha');

  const edgeVoices = [
    { name: 'Samantha', lang: 'en-US', default: false },
    { name: 'Microsoft Aria Online (Natural)', lang: 'en-US', default: false },
    { name: 'Microsoft Ana Online (Natural)', lang: 'en-US', default: false },
  ];
  assert.equal(
    pickChildishVoice(edgeVoices, 'en-US').name,
    'Microsoft Ana Online (Natural)',
  );

  const fallbackFemale = pickChildishVoice(
    [
      { name: 'Google UK English Male', lang: 'en-GB' },
      { name: 'Google UK English Female', lang: 'en-GB' },
    ],
    'en-GB',
  );
  assert.equal(fallbackFemale.name, 'Google UK English Female');
});

test('createSpeechController listens, echoes in childish voice, and handles errors', () => {
  const states = [];
  const spoken = [];
  const errors = [];
  let wordPulses = 0;
  let lastRec = null;

  class FakeUtterance {
    constructor(text) {
      this.text = text;
      this.pitch = 1;
      this.rate = 1;
      this.volume = 1;
      this.voice = null;
      this.lang = '';
      this.onend = null;
      this.onerror = null;
      this.onboundary = null;
    }
  }

  class FakeRecognition {
    constructor() {
      lastRec = this;
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
    }
    start() {}
    stop() {
      this.onend?.();
    }
    abort() {}
  }

  const fakeWin = {
    navigator: { language: 'en-US' },
    SpeechRecognition: FakeRecognition,
    SpeechSynthesisUtterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [{ name: 'Samantha', lang: 'en-US' }],
      speak(u) {
        if (!u.text) return;
        spoken.push(u);
      },
      cancel() {},
    },
    setTimeout(fn, ms) {
      if (ms === 0) fn();
      return 1;
    },
    clearTimeout() {},
  };

  const ctrl = createSpeechController({
    win: fakeWin,
    speakDelayMs: 0,
    onState: (s) => states.push(s),
    onWord: () => {
      wordPulses += 1;
    },
    onError: (code, msg) => errors.push({ code, msg }),
  });

  ctrl.toggle();
  assert.equal(ctrl.getState(), 'listening');

  lastRec.onresult({
    results: [
      Object.assign([{ transcript: 'hi bibi' }], { isFinal: true }),
    ],
  });
  lastRec.onend();

  assert.equal(ctrl.getState(), 'speaking');
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'hi bibi');
  assert.equal(spoken[0].voice.name, 'Samantha');
  assert.ok(spoken[0].pitch >= 1.2 && spoken[0].pitch <= 1.35);

  spoken[0].onboundary();
  assert.equal(wordPulses, 1);
  spoken[0].onend();
  assert.equal(ctrl.getState(), 'idle');

  // Interrupting speaking returns straight to listening
  ctrl.speak('long sentence');
  assert.equal(ctrl.getState(), 'speaking');
  ctrl.toggle();
  assert.equal(ctrl.getState(), 'listening');

  // Permission denial surfaces structured error
  lastRec.onerror({ error: 'not-allowed' });
  assert.equal(ctrl.getState(), 'idle');
  assert.equal(errors[0].code, 'not-allowed');
  assert.deepEqual(states, [
    'listening',
    'speaking',
    'idle',
    'speaking',
    'idle',
    'listening',
    'idle',
  ]);

  ctrl.dispose();
});

test('createSpeechController uses neural Web Audio voice, lip-syncs, and falls back on error', async () => {
  const states = [];
  const mouthEvents = [];
  const spokenFallback = [];
  let createdSource = null;

  class FakeAudioContext {
    constructor() {
      this.destination = {};
    }
    resume() {
      return Promise.resolve();
    }
    createBuffer(_ch, len, rate) {
      const data = new Float32Array(len);
      return {
        sampleRate: rate,
        getChannelData: () => data,
      };
    }
    createBufferSource() {
      const src = {
        buffer: null,
        playbackRate: { value: 1 },
        onended: null,
        connect() {},
        start() {},
        stop() {},
        disconnect() {},
      };
      createdSource = src;
      return src;
    }
    createAnalyser() {
      return {
        fftSize: 256,
        connect() {},
        getByteTimeDomainData(buf) {
          buf.fill(160);
        },
      };
    }
    close() {
      return Promise.resolve();
    }
  }

  class FakeUtterance {
    constructor(text) {
      this.text = text;
    }
  }

  const fakeWin = {
    navigator: { language: 'en-US' },
    AudioContext: FakeAudioContext,
    SpeechSynthesisUtterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [{ name: 'Samantha', lang: 'en-US' }],
      speak(u) {
        if (u.text) spokenFallback.push(u);
      },
      cancel() {},
    },
    setTimeout: () => 1,
    clearTimeout() {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
  };

  let shouldFail = false;
  const fakeNeural = {
    isReady: () => true,
    synthesize: async () => {
      if (shouldFail) throw new Error('boom');
      return { samples: new Float32Array([0.1, -0.1]), samplingRate: 24000 };
    },
    dispose() {},
  };

  const ctrl = createSpeechController({
    win: fakeWin,
    neuralEngine: fakeNeural,
    onState: (s) => states.push(s),
    onWord: (level, isLive) => mouthEvents.push({ level, isLive }),
  });

  await ctrl.speak('hello neural bibi');
  assert.equal(ctrl.getState(), 'speaking');
  assert.equal(createdSource.playbackRate.value, 1.18);
  assert.equal(mouthEvents[0].isLive, true);
  assert.ok(mouthEvents[0].level > 0.2);

  createdSource.onended();
  assert.equal(ctrl.getState(), 'idle');

  // Falls back cleanly to speechSynthesis if neural synthesis rejects
  shouldFail = true;
  await ctrl.speak('fallback check');
  assert.equal(spokenFallback.length, 1);
  assert.equal(spokenFallback[0].text, 'fallback check');
  assert.deepEqual(states, ['generating', 'speaking', 'idle', 'generating', 'speaking']);

  ctrl.dispose();
});

test('createSpeechController auto-stops on interim silence and streams multi-chunk audio', async () => {
  const states = [];
  const scheduledStarts = [];
  const sources = [];
  const timers = new Map();
  let timerSeq = 1;
  let lastRec = null;

  class FakeRecognition {
    constructor() {
      lastRec = this;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
    }
    start() {}
    stop() {
      this.onend?.();
    }
    abort() {}
  }

  class FakeAudioContext {
    constructor() {
      this.currentTime = 1.0;
      this.destination = {};
    }
    resume() {
      return Promise.resolve();
    }
    createBuffer(_ch, len, rate) {
      const data = new Float32Array(len);
      return {
        duration: len / rate,
        getChannelData: () => data,
      };
    }
    createBufferSource() {
      const src = {
        buffer: null,
        playbackRate: { value: 1 },
        onended: null,
        connect() {},
        start(t) {
          scheduledStarts.push(t);
        },
        stop() {},
        disconnect() {},
      };
      sources.push(src);
      return src;
    }
    createAnalyser() {
      return {
        fftSize: 256,
        connect() {},
        getByteTimeDomainData(buf) {
          buf.fill(150);
        },
      };
    }
    close() {
      return Promise.resolve();
    }
  }

  const fakeWin = {
    navigator: { language: 'en-US' },
    SpeechRecognition: FakeRecognition,
    AudioContext: FakeAudioContext,
    setTimeout(fn, ms) {
      const id = timerSeq;
      timerSeq += 1;
      if (ms === 0) fn();
      else timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
  };

  let chunkEmitter = null;
  let finishStream = null;
  const fakeNeural = {
    isReady: () => true,
    synthesizeStream(_text, { onChunk }) {
      chunkEmitter = onChunk;
      return new Promise((resolve) => {
        finishStream = resolve;
      });
    },
    cancelAll() {},
    dispose() {},
  };

  const ctrl = createSpeechController({
    win: fakeWin,
    silenceStopMs: 950,
    neuralEngine: fakeNeural,
    onState: (s) => states.push(s),
  });

  // Interim speech without isFinal triggers silence cutoff timer
  ctrl.toggle();
  lastRec.onresult({
    results: [Object.assign([{ transcript: 'hello sparkly unicorn' }], { isFinal: false })],
  });
  const silenceTimer = [...timers.values()].find((t) => t.ms === 950);
  assert.ok(silenceTimer);
  silenceTimer.fn();

  // Wait microtask for resume() before chunks arrive
  await Promise.resolve();
  assert.equal(ctrl.getState(), 'generating');

  // Chunk 1 starts speaking immediately; chunk 2 chains seamlessly back-to-back
  chunkEmitter({ samples: new Float32Array(24000), samplingRate: 24000 });
  assert.equal(ctrl.getState(), 'speaking');
  chunkEmitter({ samples: new Float32Array(12000), samplingRate: 24000 });
  finishStream();
  await Promise.resolve();

  assert.equal(sources.length, 2);
  assert.equal(scheduledStarts[0], 1.0);
  assert.ok(scheduledStarts[1] > 1.8 && scheduledStarts[1] < 1.9);

  sources[0].onended();
  assert.equal(ctrl.getState(), 'speaking');
  sources[1].onended();
  assert.equal(ctrl.getState(), 'idle');
  assert.deepEqual(states, ['listening', 'generating', 'speaking', 'idle']);

  ctrl.dispose();
});

test('createActionSchedule runs greeting wag and eats grass every 10s when idle', () => {
  const schedule = createActionSchedule({ initialWag: true });

  // Initial greeting wag
  let frame = schedule.step(0.5, true);
  assert.equal(frame.isWaggingFast, true);
  assert.equal(frame.isEating, false);

  // Finish wag
  for (let i = 0; i < 4; i += 1) {
    frame = schedule.step(0.5, true);
  }
  assert.equal(frame.isWaggingFast, false);
  assert.equal(frame.isEating, false);

  // Wait just under 10s idle -> not eating yet
  for (let i = 0; i < 19; i += 1) {
    frame = schedule.step(0.5, true);
  }
  assert.equal(frame.isEating, false);

  // Cross 10s interval -> bends neck down and munches grass
  frame = schedule.step(0.6, true);
  assert.equal(frame.isEating, true);
  frame = schedule.step(1.2, true);
  assert.ok(frame.grazeDown > 0.9);
  assert.ok(frame.chewPhase > 0);

  // Interactive tap wag interrupts eating immediately
  schedule.triggerWag();
  frame = schedule.step(0.3, true);
  assert.equal(frame.isWaggingFast, true);
  assert.equal(frame.isEating, false);

  // Speaking/listening clears wag & eat timers cleanly
  frame = schedule.step(0.1, false);
  assert.equal(frame.isWaggingFast, false);
  assert.equal(frame.isEating, false);

  // Manual eat button triggers grazing immediately
  schedule.triggerEat();
  frame = schedule.step(0.3, true);
  assert.equal(frame.isEating, true);

  assert.equal(EAT_INTERVAL_SECONDS, 10);
  assert.ok(EAT_DURATION_SECONDS > 2 && WAG_DURATION_SECONDS > 1);
});

test('toggleCharacterSelection and getStageLayout allow 1 solo or any 2 plushies and individual avatars', () => {
  // Never removes the last visible character
  assert.deepEqual(toggleCharacterSelection(['dog'], 'dog'), ['dog']);

  // Adding a second plush character forms a duo; adding a third drops the oldest
  let sel = toggleCharacterSelection(['teddy'], 'dog');
  assert.deepEqual(sel, ['teddy', 'dog']);
  sel = toggleCharacterSelection(sel, 'unicorn');
  assert.deepEqual(sel, ['dog', 'unicorn']);

  // Removing one of two returns to solo
  sel = toggleCharacterSelection(sel, 'dog');
  assert.deepEqual(sel, ['unicorn']);

  // Human avatars appear strictly individually before reveal
  assert.deepEqual(toggleCharacterSelection(['teddy', 'dog'], 'him'), ['him']);
  assert.deepEqual(toggleCharacterSelection(['him'], 'her'), ['her']);
  assert.deepEqual(toggleCharacterSelection(['her'], 'teddy'), ['teddy']);

  // Solo layout uses full scale centered
  const soloDog = getStageLayout(['dog']);
  assert.equal(soloDog.dog.visible, true);
  assert.equal(soloDog.dog.scale, 1);
  assert.equal(soloDog.dog.x, 0);
  assert.equal(soloDog.teddy.visible, false);
  assert.equal(soloDog.him.visible, false);

  // Pair plush layout shrinks both uniformly and spaces them side-by-side
  const duo = getStageLayout(['unicorn', 'dog']);
  assert.equal(duo.unicorn.visible, true);
  assert.equal(duo.dog.visible, true);
  assert.ok(duo.unicorn.scale < 1 && duo.dog.scale < 1);
  assert.equal(duo.unicorn.scale, duo.dog.scale);
  assert.ok(duo.unicorn.x < 0 && duo.dog.x > 0);

  // Couple love layout positions Him & Her close together holding hands
  const love = getStageLayout(['him', 'her']);
  assert.equal(love.inLove, true);
  assert.equal(love.him.visible, true);
  assert.equal(love.her.visible, true);
  assert.ok(love.him.x < 0 && love.her.x > 0);
});

test('isLoveRevealUnlocked stays locked until Dec 17 2026 11:59 PM unless previewed', () => {
  const before = new Date(2026, 11, 17, 23, 58, 59).getTime();
  const atReveal = new Date(2026, 11, 17, 23, 59, 0).getTime();
  const birthday = new Date(2026, 11, 18, 0, 1, 0).getTime();

  assert.equal(atReveal, REVEAL_TIMESTAMP_MS);
  assert.equal(isLoveRevealUnlocked(before, ''), false);
  assert.equal(isLoveRevealUnlocked(atReveal, ''), true);
  assert.equal(isLoveRevealUnlocked(birthday, ''), true);
  assert.equal(isLoveRevealUnlocked(before, '?preview=love'), true);
  assert.equal(isLoveRevealUnlocked(before, '?date=2026-12-18T00:05:00'), true);
});

test('static hosting assets and relative paths are intact', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/app\.js"/);
  assert.match(html, /data-char="teddy"/);
  assert.match(html, /data-char="unicorn"/);
  assert.match(html, /data-char="dog"/);
  assert.match(html, /data-char="him"/);
  assert.match(html, /data-char="her"/);
  assert.match(html, /id="proposalDialog"/);
  assert.match(html, /id="birthdayDialog"/);
  assert.ok(fs.existsSync(path.join(ROOT, '.nojekyll')));
  assert.ok(fs.existsSync(path.join(ROOT, 'vercel.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'motion.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'tts-worker.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'plush-shared.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'teddy-model.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'unicorn-model.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'dog-model.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'avatars-model.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'stage.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'styles.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'app.js')));
});
