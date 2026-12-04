import { createPlushStage } from './stage.js';
import { createSpeechController } from './speech.js';
import { toggleCharacterSelection } from './motion.js';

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

const CHAR_INFO = {
  teddy: {
    name: 'Bibi',
    fullName: 'Bibi Teddy',
    treatNoun: 'Tea',
    treatStatus: 'Sipping tea...',
    treatPhrase: 'Bibi sips pink tea',
    greetStatus: 'Waving!',
  },
  unicorn: {
    name: 'Uni',
    fullName: 'Uni Unicorn',
    treatNoun: 'Grass',
    treatStatus: 'Eating grass...',
    treatPhrase: 'Uni snacks on meadow grass',
    greetStatus: 'Wagging tail!',
  },
  dog: {
    name: 'Coco',
    fullName: 'Coco Puppy',
    treatNoun: 'Walk',
    treatStatus: 'Prancing!',
    treatPhrase: 'Coco trots happily with her tongue out',
    greetStatus: 'Happy barks!',
  },
};

function describeSelection(sel) {
  if (sel.length === 1) {
    const info = CHAR_INFO[sel[0]];
    return {
      brand: info.fullName,
      treatBtn: sel[0] === 'teddy' ? 'Sip Tea' : sel[0] === 'unicorn' ? 'Eat Grass' : 'Prance Walk',
      treatStatus: info.treatStatus,
      greetStatus: info.greetStatus,
      treatBubbleText: `${info.treatPhrase}!`,
      speakerLabel: `${info.name} says`,
      idleText: "Hi! Talk to me and I'll repeat it right back!",
    };
  }
  const a = CHAR_INFO[sel[0]];
  const b = CHAR_INFO[sel[1]];
  return {
    brand: `${a.name} & ${b.name}`,
    treatBtn: `${a.treatNoun} & ${b.treatNoun}`,
    treatStatus: 'Play time...',
    greetStatus: 'Saying hi!',
    treatBubbleText: `${a.treatPhrase} while ${b.treatPhrase}!`,
    speakerLabel: `${a.name} & ${b.name} say`,
    idleText: "Hi! Talk to us and we'll repeat it right back!",
  };
}

let selection = ['teddy', 'dog'];

let stage = null;
try {
  stage = createPlushStage(canvas, {
    initialSelection: selection,
    onPoke: () => {
      if (speech.getState() === 'idle') {
        const meta = describeSelection(selection);
        bubbleLabel.textContent = 'Heehee!';
        bubbleText.textContent = `${meta.brand} — tap the mic and say anything!`;
      }
    },
    onActionChange: (actionTag) => {
      if (speech.getState() !== 'idle') return;
      const meta = describeSelection(selection);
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
      bubbleText.textContent = describeSelection(selection).idleText;
    }
    prevState = nextState;
  },
  onTranscript(text) {
    bubbleLabel.textContent = 'Hearing you';
    bubbleText.textContent = `"${text}"`;
  },
  onSpeakStart(text) {
    bubbleLabel.textContent = describeSelection(selection).speakerLabel;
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

function applySelection(nextSelection) {
  selection = nextSelection;
  const meta = describeSelection(selection);
  brandName.textContent = meta.brand;
  treatBtn.textContent = meta.treatBtn;
  treatBtn.setAttribute('aria-label', `Play ${meta.treatBtn} animation`);

  charBtns.forEach((btn) => {
    const active = selection.includes(btn.dataset.char);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  stage?.setSelection(selection);
  if (speech.getState() === 'idle') {
    bubbleLabel.textContent = 'Tap mic & say something';
    bubbleText.textContent = meta.idleText;
  }
}

applySelection(selection);

if (!speech.isSTTSupported) {
  micBtn.hidden = true;
  fallbackForm.hidden = false;
  bubbleLabel.textContent = 'Type to talk';
  bubbleText.textContent =
    'Voice mic is unavailable in this browser — type a phrase below!';
}

charBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = toggleCharacterSelection(selection, btn.dataset.char);
    if (next.length === 1 && selection.length === 1 && next[0] === selection[0]) {
      stage?.poke();
      return;
    }
    applySelection(next);
  });
});

micBtn.addEventListener('click', () => {
  speech.toggle();
});

treatBtn.addEventListener('click', () => {
  stage?.triggerTreat();
  if (speech.getState() === 'idle') {
    const meta = describeSelection(selection);
    bubbleLabel.textContent = meta.treatBtn;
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
