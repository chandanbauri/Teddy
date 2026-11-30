import { createUnicornScene } from './unicorn.js';
import { createSpeechController } from './speech.js';

const canvas = document.getElementById('teddyCanvas');
const webglFallback = document.getElementById('webglFallback');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const voiceBadge = document.getElementById('voiceBadge');
const speechBubble = document.getElementById('speechBubble');
const bubbleLabel = document.getElementById('bubbleLabel');
const bubbleText = document.getElementById('bubbleText');
const micBtn = document.getElementById('micBtn');
const micLabel = document.getElementById('micLabel');
const waveBtn = document.getElementById('waveBtn');
const fallbackForm = document.getElementById('fallbackForm');
const fallbackInput = document.getElementById('fallbackInput');

let unicornScene = null;
try {
  unicornScene = createUnicornScene(canvas, {
    onPoke: () => {
      if (speech.getState() === 'idle') {
        bubbleLabel.textContent = 'Heehee!';
        bubbleText.textContent = 'Tail wags! Tap the mic and say something!';
      }
    },
    onActionChange: (actionTag) => {
      if (speech.getState() !== 'idle') return;
      if (actionTag === 'eating') {
        statusText.textContent = 'Eating grass...';
      } else if (actionTag === 'wagging') {
        statusText.textContent = 'Wagging tail!';
      } else {
        statusText.textContent = 'Ready';
      }
    },
  });
} catch {
  canvas.hidden = true;
  webglFallback.hidden = false;
}

const STATE_UI = {
  idle: {
    status: 'Ready',
    micText: 'Tap to Talk',
    micAria: 'Start talking',
  },
  listening: {
    status: 'Listening...',
    micText: 'Listening... Tap to Stop',
    micAria: 'Stop listening',
  },
  generating: {
    status: 'Thinking...',
    micText: 'Thinking... Tap to Cancel',
    micAria: 'Cancel and talk again',
  },
  speaking: {
    status: 'Speaking...',
    micText: 'Speaking... Tap to Talk',
    micAria: 'Interrupt and talk again',
  },
};

let hadError = false;
let prevState = 'idle';

const speech = createSpeechController({
  onState(nextState) {
    unicornScene?.setState(nextState);
    const ui = STATE_UI[nextState];
    statusDot.dataset.state = nextState;
    statusText.textContent = ui.status;
    speechBubble.dataset.state = nextState;
    micBtn.classList.toggle('is-listening', nextState === 'listening');
    micBtn.classList.toggle(
      'is-speaking',
      nextState === 'speaking' || nextState === 'generating',
    );
    micBtn.setAttribute('aria-pressed', String(nextState === 'listening'));
    micBtn.setAttribute('aria-label', ui.micAria);
    micLabel.textContent = ui.micText;

    if (nextState === 'listening') {
      hadError = false;
      bubbleLabel.textContent = 'Listening to you';
      bubbleText.textContent = 'Go ahead, say anything...';
    } else if (nextState === 'idle' && prevState === 'listening' && !hadError) {
      bubbleLabel.textContent = 'Tap mic & say something';
      bubbleText.textContent = "Hi! Talk to me and I'll repeat it right back!";
    }
    prevState = nextState;
  },
  onTranscript(text) {
    bubbleLabel.textContent = 'Hearing you';
    bubbleText.textContent = `"${text}"`;
  },
  onSpeakStart(text) {
    bubbleLabel.textContent = 'Bibi says';
    bubbleText.textContent = `"${text}"`;
  },
  onWord(level, isLive) {
    unicornScene?.pulseMouth(level, isLive);
  },
  onEngineStatus({ phase, percent }) {
    if (phase === 'loading') {
      voiceBadge.dataset.ready = 'false';
      voiceBadge.textContent =
        percent > 0 ? `Loading HD Voice ${percent}%` : 'Loading HD Voice...';
    } else if (phase === 'ready') {
      voiceBadge.dataset.ready = 'true';
      voiceBadge.textContent = 'HD Child Voice Ready';
    } else {
      voiceBadge.dataset.ready = 'false';
      voiceBadge.textContent = 'Standard Voice';
    }
  },
  onError(code, message) {
    hadError = true;
    bubbleLabel.textContent = 'Oops';
    bubbleText.textContent = message;
    if (code === 'not-allowed' || code === 'stt-unsupported') {
      fallbackForm.hidden = false;
    }
  },
});

if (!speech.isSTTSupported) {
  micBtn.hidden = true;
  fallbackForm.hidden = false;
  bubbleLabel.textContent = 'Type to talk';
  bubbleText.textContent =
    'Voice mic is unavailable in this browser — type a phrase below!';
}

micBtn.addEventListener('click', () => {
  speech.toggle();
});

waveBtn.addEventListener('click', () => {
  unicornScene?.eatGrass();
  if (speech.getState() === 'idle') {
    bubbleLabel.textContent = 'Munch munch!';
    bubbleText.textContent = 'Bibi is snacking on sparkly meadow grass!';
  }
});

fallbackForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = fallbackInput.value.trim();
  if (!value) return;
  fallbackInput.value = '';
  unicornScene?.poke();
  speech.speak(value);
});

window.addEventListener('pagehide', () => {
  speech.dispose();
  unicornScene?.dispose();
});
