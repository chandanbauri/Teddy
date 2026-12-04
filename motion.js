export const TREAT_INTERVAL_SECONDS = 10;
export const EAT_INTERVAL_SECONDS = TREAT_INTERVAL_SECONDS;
export const EAT_DURATION_SECONDS = 3.8;
export const SIP_DURATION_SECONDS = 3.2;
export const WAG_DURATION_SECONDS = 2.4;

const STAGE_LAYOUTS = {
  teddy: {
    teddy: { visible: true, x: 0, scale: 1 },
    unicorn: { visible: false, x: 0, scale: 0 },
    halfWidth: 1.28,
    minDist: 4.5,
    camY: 0.25,
    lookYDesktop: -0.05,
    lookYMobile: -0.14,
  },
  unicorn: {
    teddy: { visible: false, x: 0, scale: 0 },
    unicorn: { visible: true, x: 0, scale: 1 },
    halfWidth: 0.96,
    minDist: 3.35,
    camY: 0.24,
    lookYDesktop: -0.02,
    lookYMobile: -0.15,
  },
  both: {
    teddy: { visible: true, x: -0.64, scale: 0.64 },
    unicorn: { visible: true, x: 0.64, scale: 0.64 },
    halfWidth: 1.24,
    minDist: 4.2,
    camY: 0.22,
    lookYDesktop: -0.04,
    lookYMobile: -0.12,
  },
};

export function getStageLayout(mode = 'both') {
  return STAGE_LAYOUTS[mode] || STAGE_LAYOUTS.both;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Coordinates greeting wave/wag and a 10-second periodic idle treat (tea or grass).
 */
export function createActionSchedule({
  initialGreet = true,
  greetDuration = WAG_DURATION_SECONDS,
  treatDuration = EAT_DURATION_SECONDS,
  treatInterval = TREAT_INTERVAL_SECONDS,
  // Backwards-compatible alias for earlier callers/tests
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
