export const TREAT_INTERVAL_SECONDS = 10;
export const EAT_INTERVAL_SECONDS = TREAT_INTERVAL_SECONDS;
export const EAT_DURATION_SECONDS = 3.8;
export const SIP_DURATION_SECONDS = 3.2;
export const WALK_BURST_SECONDS = 3.6;
export const WAG_DURATION_SECONDS = 2.4;

export const CHARACTER_IDS = ['teddy', 'unicorn', 'dog'];

const SOLO_FRAMING = {
  teddy: { halfWidth: 1.28, minDist: 4.5, camY: 0.25, lookYDesktop: -0.05, lookYMobile: -0.14 },
  unicorn: { halfWidth: 0.96, minDist: 3.35, camY: 0.24, lookYDesktop: -0.02, lookYMobile: -0.15 },
  dog: { halfWidth: 1.05, minDist: 3.6, camY: 0.22, lookYDesktop: -0.04, lookYMobile: -0.14 },
};

const DUO_FRAMING = {
  halfWidth: 1.26,
  minDist: 4.25,
  camY: 0.22,
  lookYDesktop: -0.04,
  lookYMobile: -0.12,
};

export function normalizeSelection(selection) {
  if (!Array.isArray(selection)) {
    return selection && SOLO_FRAMING[selection] ? [selection] : ['teddy', 'dog'];
  }
  const seen = [];
  for (const id of selection) {
    if (SOLO_FRAMING[id] && !seen.includes(id)) seen.push(id);
  }
  if (seen.length === 0) return ['teddy', 'dog'];
  return seen.slice(-2);
}

/**
 * Toggles a character while enforcing 1 or 2 visible characters (never 0 or 3).
 */
export function toggleCharacterSelection(current, id) {
  if (!SOLO_FRAMING[id]) return normalizeSelection(current);
  const active = normalizeSelection(current);
  if (active.includes(id)) {
    return active.length > 1 ? active.filter((item) => item !== id) : active;
  }
  return active.length >= 2 ? [active[1], id] : [...active, id];
}

export function getStageLayout(selection = ['teddy', 'dog']) {
  const active = normalizeSelection(selection);
  const isDuo = active.length === 2;
  const slots = {};

  for (const id of CHARACTER_IDS) {
    const idx = active.indexOf(id);
    if (idx === -1) {
      slots[id] = { visible: false, x: 0, scale: 0 };
    } else if (isDuo) {
      slots[id] = { visible: true, x: idx === 0 ? -0.64 : 0.64, scale: 0.64 };
    } else {
      slots[id] = { visible: true, x: 0, scale: 1 };
    }
  }

  const framing = isDuo ? DUO_FRAMING : SOLO_FRAMING[active[0]];
  return {
    active,
    ...slots,
    ...framing,
  };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Coordinates greeting wave/wag and a 10-second periodic idle treat.
 */
export function createActionSchedule({
  initialGreet = true,
  greetDuration = WAG_DURATION_SECONDS,
  treatDuration = EAT_DURATION_SECONDS,
  treatInterval = TREAT_INTERVAL_SECONDS,
  initialWag,
} = {}) {
  const shouldGreet = initialWag !== undefined ? initialWag : initialGreet;
  let greetRemaining = shouldGreet ? greetDuration : 0;
  let treatElapsed = -1;
  let idleSinceTreat = 0;

  function triggerGreet(duration = greetDuration) {
    greetRemaining = Math.max(greetRemaining, duration);
    treatElapsed = -1;
  }

  function triggerTreat() {
    greetRemaining = 0;
    idleSinceTreat = 0;
    if (treatElapsed < 0) treatElapsed = 0;
  }

  function resetForSpeech() {
    greetRemaining = 0;
    treatElapsed = -1;
    idleSinceTreat = 0;
  }

  function step(dt, isIdle) {
    if (!isIdle) {
      resetForSpeech();
      return {
        greetWeight: 0,
        wagWeight: 0,
        treatProgress: 0,
        midPhase: 0,
        grazeDown: 0,
        chewPhase: 0,
        isGreeting: false,
        isWaggingFast: false,
        isTreating: false,
        isEating: false,
      };
    }

    let greetWeight = 0;
    if (greetRemaining > 0) {
      greetRemaining = Math.max(0, greetRemaining - dt);
      const elapsed = greetDuration - greetRemaining;
      const rampIn = smoothstep(0, 0.25, elapsed);
      const rampOut = smoothstep(0, 0.35, greetRemaining);
      greetWeight = Math.min(rampIn, rampOut);
    } else if (treatElapsed >= 0) {
      treatElapsed += dt;
      if (treatElapsed >= treatDuration) {
        treatElapsed = -1;
      }
    } else {
      idleSinceTreat += dt;
      if (idleSinceTreat >= treatInterval) {
        treatElapsed = idleSinceTreat - treatInterval;
        idleSinceTreat = 0;
      }
    }

    let treatProgress = 0;
    let midPhase = 0;
    if (treatElapsed >= 0) {
      const ramp = 0.82;
      const endMid = treatDuration - ramp;
      if (treatElapsed < ramp) {
        treatProgress = smoothstep(0, ramp, treatElapsed);
      } else if (treatElapsed < endMid) {
        treatProgress = 1;
        midPhase = (treatElapsed - ramp) / (endMid - ramp);
      } else {
        treatProgress = 1 - smoothstep(endMid, treatDuration, treatElapsed);
      }
    }

    const isGreeting = greetWeight > 0.02;
    const isTreating = treatElapsed >= 0;
    return {
      greetWeight,
      wagWeight: greetWeight,
      treatProgress,
      midPhase,
      grazeDown: treatProgress,
      chewPhase: midPhase,
      isGreeting,
      isWaggingFast: isGreeting,
      isTreating,
      isEating: isTreating,
    };
  }

  return {
    triggerGreet,
    triggerTreat,
    triggerWag: triggerGreet,
    triggerEat: triggerTreat,
    resetForSpeech,
    step,
  };
}
