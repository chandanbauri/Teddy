export const SIP_INTERVAL_SECONDS = 10;
export const SIP_DURATION_SECONDS = 3.2;
export const WAVE_DURATION_SECONDS = 2.2;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Coordinates interactive hand-waving and the 10-second idle tea-sipping cycle.
 */
export function createActionSchedule({ initialWave = true } = {}) {
  let waveRemaining = initialWave ? WAVE_DURATION_SECONDS : 0;
  let sipElapsed = -1;
  let idleSinceSip = 0;

  function triggerWave(duration = WAVE_DURATION_SECONDS) {
    waveRemaining = Math.max(waveRemaining, duration);
    sipElapsed = -1;
  }

  function resetForSpeech() {
    waveRemaining = 0;
    sipElapsed = -1;
    idleSinceSip = 0;
  }

  function step(dt, isIdle) {
    if (!isIdle) {
      resetForSpeech();
      return {
        waveWeight: 0,
        sipLift: 0,
        sipTilt: 0,
        isWaving: false,
        isSipping: false,
      };
    }

    let waveWeight = 0;
    if (waveRemaining > 0) {
      waveRemaining = Math.max(0, waveRemaining - dt);
      const elapsed = WAVE_DURATION_SECONDS - waveRemaining;
      const rampIn = smoothstep(0, 0.25, elapsed);
      const rampOut = smoothstep(0, 0.35, waveRemaining);
      waveWeight = Math.min(rampIn, rampOut);
    } else if (sipElapsed >= 0) {
      sipElapsed += dt;
      if (sipElapsed >= SIP_DURATION_SECONDS) {
        sipElapsed = -1;
      }
    } else {
      idleSinceSip += dt;
      if (idleSinceSip >= SIP_INTERVAL_SECONDS) {
        sipElapsed = idleSinceSip - SIP_INTERVAL_SECONDS;
        idleSinceSip = 0;
      }
    }

    let sipLift = 0;
    let sipTilt = 0;
    if (sipElapsed >= 0) {
      if (sipElapsed < 0.8) {
        sipLift = smoothstep(0, 0.8, sipElapsed);
      } else if (sipElapsed < 2.35) {
        sipLift = 1;
        const u = (sipElapsed - 0.8) / 1.55;
        sipTilt = Math.pow(Math.sin(u * Math.PI), 1.3);
      } else {
        sipLift = 1 - smoothstep(2.35, SIP_DURATION_SECONDS, sipElapsed);
      }
    }

    return {
      waveWeight,
      sipLift,
      sipTilt,
      isWaving: waveWeight > 0.02,
      isSipping: sipElapsed >= 0,
    };
  }

  return {
    triggerWave,
    resetForSpeech,
    step,
  };
}
