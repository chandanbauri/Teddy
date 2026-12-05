export const TREAT_INTERVAL_SECONDS = 10;
export const EAT_INTERVAL_SECONDS = TREAT_INTERVAL_SECONDS;
export const EAT_DURATION_SECONDS = 3.8;
export const SIP_DURATION_SECONDS = 3.2;
export const WALK_BURST_SECONDS = 3.6;
export const WAG_DURATION_SECONDS = 2.4;

export const PLUSH_IDS = ['teddy', 'unicorn', 'dog'];
export const AVATAR_IDS = ['him', 'her'];
export const CHARACTER_IDS = [...PLUSH_IDS, ...AVATAR_IDS];

// Reveals after Dec 17, 2026 11:59 PM local time
export const REVEAL_TIMESTAMP_MS = new Date(2026, 11, 17, 23, 59, 0, 0).getTime();

const SOLO_FRAMING = {
  teddy: { halfWidth: 1.28, minDist: 4.5, camY: 0.25, lookYDesktop: -0.05, lookYMobile: -0.14 },
  unicorn: { halfWidth: 0.96, minDist: 3.35, camY: 0.24, lookYDesktop: -0.02, lookYMobile: -0.15 },
  dog: { halfWidth: 1.05, minDist: 3.6, camY: 0.22, lookYDesktop: -0.04, lookYMobile: -0.14 },
  him: { halfWidth: 0.72, minDist: 3.6, camY: 0.28, lookYDesktop: 0.08, lookYMobile: 0.0 },
  her: { halfWidth: 0.72, minDist: 3.5, camY: 0.26, lookYDesktop: 0.06, lookYMobile: -0.02 },
};

const DUO_FRAMING = {
  halfWidth: 1.26,
  minDist: 4.25,
  camY: 0.22,
  lookYDesktop: -0.04,
  lookYMobile: -0.12,
};

const LOVE_FRAMING = {
  halfWidth: 1.02,
  minDist: 4.35,
  camY: 0.34,
  lookYDesktop: 0.16,
  lookYMobile: 0.08,
};

export function isLoveRevealUnlocked(nowMs = Date.now(), search = '') {
  if (search) {
    const params = new URLSearchParams(search);
    if (params.get('preview') === 'love' || params.get('preview') === 'birthday') {
      return true;
    }
    const overrideDate = params.get('date');
    if (overrideDate) {
      const parsed = Date.parse(overrideDate);
      if (!Number.isNaN(parsed)) return parsed >= REVEAL_TIMESTAMP_MS;
    }
  }
  return nowMs >= REVEAL_TIMESTAMP_MS;
}

export function isCoupleSelection(selection) {
  return (
    Array.isArray(selection) &&
    selection.length === 2 &&
    selection.includes('him') &&
    selection.includes('her')
  );
}

export function normalizeSelection(selection, { allowCouple = false } = {}) {
  if (!Array.isArray(selection)) {
    return selection && SOLO_FRAMING[selection] ? [selection] : ['teddy', 'dog'];
  }
  const seen = [];
  for (const id of selection) {
    if (SOLO_FRAMING[id] && !seen.includes(id)) seen.push(id);
  }
  if (seen.length === 0) return ['teddy', 'dog'];

  const hasAvatar = seen.some((id) => AVATAR_IDS.includes(id));
  if (hasAvatar) {
    if (allowCouple && seen.includes('him') && seen.includes('her')) {
      return ['him', 'her'];
    }
    // Avatars appear strictly individually outside the unlocked couple scene.
    const lastAvatar = [...seen].reverse().find((id) => AVATAR_IDS.includes(id));
    return [lastAvatar];
  }

  return seen.slice(-2);
}

/**
 * Toggles characters: plush pets allow 1 or any 2; human avatars appear solo unless couple is unlocked.
 */
export function toggleCharacterSelection(current, id, { allowCouple = false } = {}) {
  if (!SOLO_FRAMING[id]) return normalizeSelection(current, { allowCouple });
  const active = normalizeSelection(current, { allowCouple });

  if (AVATAR_IDS.includes(id)) {
    if (allowCouple && active.includes(id) && active.length === 2) {
      return active.filter((item) => item !== id);
    }
    return [id];
  }

  // Switching from an avatar to a plush pet starts fresh with that plush pet.
  if (active.some((item) => AVATAR_IDS.includes(item))) {
    return [id];
  }

  if (active.includes(id)) {
    return active.length > 1 ? active.filter((item) => item !== id) : active;
  }
  return active.length >= 2 ? [active[1], id] : [...active, id];
}

export function getStageLayout(selection = ['teddy', 'dog']) {
  const inLove = isCoupleSelection(selection);
  const active = normalizeSelection(selection, { allowCouple: inLove });
  const isDuo = active.length === 2;
  const slots = {};

  for (const id of CHARACTER_IDS) {
    const idx = active.indexOf(id);
    if (idx === -1) {
      slots[id] = { visible: false, x: 0, scale: 0 };
    } else if (inLove) {
      // Close hand-holding distance, full human proportions
      slots[id] = { visible: true, x: id === 'him' ? -0.34 : 0.34, scale: 1 };
    } else if (isDuo) {
      slots[id] = { visible: true, x: idx === 0 ? -0.64 : 0.64, scale: 0.64 };
    } else {
      slots[id] = { visible: true, x: 0, scale: 1 };
    }
  }

  const framing = inLove ? LOVE_FRAMING : isDuo ? DUO_FRAMING : SOLO_FRAMING[active[0]];
  return {
    active,
    inLove,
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
