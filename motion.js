export const EAT_INTERVAL_SECONDS = 10;
export const EAT_DURATION_SECONDS = 3.8;
export const WAG_DURATION_SECONDS = 2.4;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Coordinates excited tail wagging and the 10-second idle grass-eating cycle.
 */
export function createActionSchedule({ initialWag = true } = {}) {
  let wagRemaining = initialWag ? WAG_DURATION_SECONDS : 0;
  let eatElapsed = -1;
  let idleSinceEat = 0;

  function triggerWag(duration = WAG_DURATION_SECONDS) {
    wagRemaining = Math.max(wagRemaining, duration);
    eatElapsed = -1;
  }

  function triggerEat() {
    wagRemaining = 0;
    idleSinceEat = 0;
    if (eatElapsed < 0) eatElapsed = 0;
  }

  function resetForSpeech() {
    wagRemaining = 0;
    eatElapsed = -1;
    idleSinceEat = 0;
  }

  function step(dt, isIdle) {
    if (!isIdle) {
      resetForSpeech();
      return {
        wagWeight: 0,
        grazeDown: 0,
        chewPhase: 0,
        isWaggingFast: false,
        isEating: false,
      };
    }

    let wagWeight = 0;
    if (wagRemaining > 0) {
      wagRemaining = Math.max(0, wagRemaining - dt);
      const elapsed = WAG_DURATION_SECONDS - wagRemaining;
      const rampIn = smoothstep(0, 0.25, elapsed);
      const rampOut = smoothstep(0, 0.35, wagRemaining);
      wagWeight = Math.min(rampIn, rampOut);
    } else if (eatElapsed >= 0) {
      eatElapsed += dt;
      if (eatElapsed >= EAT_DURATION_SECONDS) {
        eatElapsed = -1;
      }
    } else {
      idleSinceEat += dt;
      if (idleSinceEat >= EAT_INTERVAL_SECONDS) {
        eatElapsed = idleSinceEat - EAT_INTERVAL_SECONDS;
        idleSinceEat = 0;
      }
    }

    let grazeDown = 0;
    let chewPhase = 0;
    if (eatElapsed >= 0) {
      if (eatElapsed < 0.85) {
        grazeDown = smoothstep(0, 0.85, eatElapsed);
      } else if (eatElapsed < 2.95) {
        grazeDown = 1;
        chewPhase = (eatElapsed - 0.85) / 2.1;
      } else {
        grazeDown = 1 - smoothstep(2.95, EAT_DURATION_SECONDS, eatElapsed);
      }
    }

    return {
      wagWeight,
      grazeDown,
      chewPhase,
      isWaggingFast: wagWeight > 0.02,
      isEating: eatElapsed >= 0,
    };
  }

  return {
    triggerWag,
    triggerEat,
    resetForSpeech,
    step,
  };
}
