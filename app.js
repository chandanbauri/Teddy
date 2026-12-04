import { createPlushStage } from './stage.js';
import { createSpeechController } from './speech.js';

const canvas = document.getElementById('teddyCanvas');
const webglFallback = document.getElementById('webglFallback');
const brandName = document.getElementById('brandName');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const voiceBadge = document.getElementById('voiceBadge');
const speechBubble = document.getElementById('speechBubble');
const bubbleLabel = document.getElementById('bubbleLabel');
const bubbleText = document.getElementById('bubbleText');
const micBtn = document.getElementById('micBtn');
const micLabel = document.getElementById('micLabel');
const treatBtn = document.getElementById('treatBtn');
const charBtns = Array.from(document.querySelectorAll('.char-btn'));
const fallbackForm = document.getElementById('fallbackForm');
const fallbackInput = document.getElementById('fallbackInput');

const MODE_META = {
  teddy: {
    brand: 'Bibi Teddy',
    treatBtn: 'Sip Tea',
    treatAria: 'Make Bibi sip tea',
    greetStatus: 'Waving!',
    treatStatus: 'Sipping tea...',
    treatBubbleTitle: 'Sip sip!',
    treatBubbleText: 'Bibi is enjoying a warm cup of pink tea!',
    pokeText: 'Hi! Tap the mic and say something!',
    speakerLabel: 'Bibi says',
    idleText: "Hi! Talk to me and I'll repeat it right back!",
  },
  unicorn: {
    brand: 'Uni Unicorn',
    treatBtn: 'Eat Grass',
    treatAria: 'Make Uni eat grass',
    greetStatus: 'Wagging tail!',
    treatStatus: 'Eating grass...',
    treatBubbleTitle: 'Munch munch!',
    treatBubbleText: 'Uni is snacking on sparkly meadow grass!',
    pokeText: 'Tail wags! Tap the mic and say something!',
    speakerLabel: 'Uni says',
    idleText: "Hi! Talk to me and I'll repeat it right back!",
  },
  both: {
    brand: 'Bibi & Uni',
    treatBtn: 'Tea & Grass',
    treatAria: 'Make Bibi sip tea and Uni eat grass',
    greetStatus: 'Saying hi!',
    treatStatus: 'Snack time...',
    treatBubbleTitle: 'Tea & Grass!',
    treatBubbleText: 'Bibi sips pink tea while Uni snacks on meadow grass!',
    pokeText: 'Bibi waves and Uni wags her tail!',
    speakerLabel: 'Bibi & Uni say',
    idleText: "Hi! Talk to us and we'll repeat it right back!",
  },
};

let currentMode = 'both';

let stage = null;
try {
  stage = createPlushStage(canvas, {
    initialMode: currentMode,
    onPoke: () => {
      if (speech.getState() === 'idle') {
        bubbleLabel.textContent = 'Heehee!';
        bubbleText.textContent = MODE_META[currentMode].pokeText;
      }
    },
    onActionChange: (actionTag) => {
      if (speech.getState() !== 'idle') return;
      const meta = MODE_META[currentMode];
      if (actionTag === 'treating') {
        statusText.textContent = meta.treatStatus;
      } else if (actionTag === 'greeting') {
        statusText.textContent = meta.greetStatus;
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
    stage?.setState(nextState);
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
      bubbleText.textContent = MODE_META[currentMode].idleText;
    }
    prevState = nextState;
  },
  onTranscript(text) {
    bubbleLabel.textContent = 'Hearing you';
    bubbleText.textContent = `"${text}"`;
  },
  onSpeakStart(text) {
    bubbleLabel.textContent = MODE_META[currentMode].speakerLabel;
    bubbleText.textContent = `"${text}"`;
  },
  onWord(level, isLive) {
    stage?.pulseMouth(level, isLive);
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

function setCharacterMode(nextMode) {
  if (!MODE_META[nextMode]) return;
  currentMode = nextMode;
  const meta = MODE_META[nextMode];
  brandName.textContent = meta.brand;
  treatBtn.textContent = meta.treatBtn;
  treatBtn.setAttribute('aria-label', meta.treatAria);

  charBtns.forEach((btn) => {
    const active = btn.dataset.mode === nextMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  stage?.setMode(nextMode);
  if (speech.getState() === 'idle') {
    bubbleLabel.textContent = 'Tap mic & say something';
    bubbleText.textContent = meta.idleText;
  }
}

if (!speech.isSTTSupported) {
  micBtn.hidden = true;
  fallbackForm.hidden = false;
  bubbleLabel.textContent = 'Type to talk';
  bubbleText.textContent =
    'Voice mic is unavailable in this browser — type a phrase below!';
}

charBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    setCharacterMode(btn.dataset.mode);
  });
});

micBtn.addEventListener('click', () => {
  speech.toggle();
});

treatBtn.addEventListener('click', () => {
  stage?.triggerTreat();
  if (speech.getState() === 'idle') {
    const meta = MODE_META[currentMode];
    bubbleLabel.textContent = meta.treatBubbleTitle;
    bubbleText.textContent = meta.treatBubbleText;
  }
});

fallbackForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = fallbackInput.value.trim();
  if (!value) return;
  fallbackInput.value = '';
  stage?.poke();
  speech.speak(value);
});

window.addEventListener('pagehide', () => {
  speech.dispose();
  stage?.dispose();
});
