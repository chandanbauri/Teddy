import { KokoroTTS } from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let ttsPromise = null;
const fileProgress = new Map();

function emitLoadProgress(info) {
  if (!info || !info.file) return;
  if (typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
    fileProgress.set(info.file, { loaded: info.loaded, total: info.total });
  }
  let loaded = 0;
  let total = 0;
  for (const entry of fileProgress.values()) {
    loaded += entry.loaded;
    total += entry.total;
  }
  if (total > 0) {
    self.postMessage({
      type: 'progress',
      percent: Math.min(99, Math.round((loaded / total) * 100)),
    });
  }
}

async function getTTS() {
  if (!ttsPromise) {
    ttsPromise = KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: emitLoadProgress,
    }).catch((err) => {
      ttsPromise = null;
      throw err;
    });
  }
  return ttsPromise;
}

self.onmessage = async (event) => {
  const { type, id, text, voice = 'af_bella', speed = 0.96 } = event.data || {};

  if (type === 'load') {
    try {
      await getTTS();
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({
        type: 'load-error',
        message: err?.message || 'Failed to load neural voice model.',
      });
    }
    return;
  }

  if (type === 'generate') {
    try {
      const tts = await getTTS();
      const rawAudio = await tts.generate(text, { voice, speed });
      const raw = rawAudio.audio || rawAudio.data;
      const samples =
        raw instanceof Float32Array &&
        raw.byteOffset === 0 &&
        raw.byteLength === raw.buffer.byteLength
          ? raw
          : new Float32Array(raw);
      const samplingRate = rawAudio.sampling_rate || rawAudio.samplingRate || 24000;

      self.postMessage(
        {
          type: 'audio',
          id,
          samples,
          samplingRate,
        },
        [samples.buffer],
      );
    } catch (err) {
      self.postMessage({
        type: 'error',
        id,
        message: err?.message || 'Speech generation failed.',
      });
    }
  }
};
