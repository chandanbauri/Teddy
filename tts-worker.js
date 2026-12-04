import {
  KokoroTTS,
  TextSplitterStream,
} from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let ttsPromise = null;
const fileProgress = new Map();
const cancelledIds = new Set();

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

function toTransferableSamples(rawAudio) {
  const raw = rawAudio.audio || rawAudio.data;
  const samples =
    raw instanceof Float32Array &&
    raw.byteOffset === 0 &&
    raw.byteLength === raw.buffer.byteLength
      ? raw
      : new Float32Array(raw);
  const samplingRate = rawAudio.sampling_rate || rawAudio.samplingRate || 24000;
  return { samples, samplingRate };
}

async function getTTS() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const tts = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: emitLoadProgress,
      });
      // Dry-run one short token to compile WASM kernels before first user utterance.
      try {
        await tts.generate('hi', { voice: 'af_bella', speed: 0.96 });
      } catch {
        // Ignore warmup failures; regular synthesis still works.
      }
      return tts;
    })().catch((err) => {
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

  if (type === 'cancel') {
    if (id !== undefined) cancelledIds.add(id);
    return;
  }

  if (type === 'generate') {
    try {
      const tts = await getTTS();
      if (cancelledIds.has(id)) {
        cancelledIds.delete(id);
        return;
      }

      if (typeof TextSplitterStream === 'function' && typeof tts.stream === 'function') {
        const splitter = new TextSplitterStream();
        const stream = tts.stream(splitter, { voice, speed });
        splitter.push(text);
        splitter.close();

        for await (const part of stream) {
          if (cancelledIds.has(id)) break;
          const { samples, samplingRate } = toTransferableSamples(part.audio);
          self.postMessage(
            { type: 'chunk', id, samples, samplingRate },
            [samples.buffer],
          );
        }
      } else {
        const rawAudio = await tts.generate(text, { voice, speed });
        if (!cancelledIds.has(id)) {
          const { samples, samplingRate } = toTransferableSamples(rawAudio);
          self.postMessage(
            { type: 'chunk', id, samples, samplingRate },
            [samples.buffer],
          );
        }
      }

      cancelledIds.delete(id);
      self.postMessage({ type: 'done', id });
    } catch (err) {
      cancelledIds.delete(id);
      self.postMessage({
        type: 'error',
        id,
        message: err?.message || 'Speech generation failed.',
      });
    }
  }
};
