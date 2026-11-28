import { env, pipeline } from './asr-runtime/transformers.js';

const runtime = new URL('./asr-runtime/', self.location.href);
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = new URL('models/', runtime).pathname;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('ort-wasm-simd-threaded.mjs', runtime).href,
  wasm: new URL('ort-wasm-simd-threaded.wasm', runtime).href,
};
env.useWasmCache = false;

let recognizer;
self.onmessage = async ({data: samples}) => {
  try {
    if (!recognizer) {
      self.postMessage({stage:'loading'});
      recognizer = await pipeline('automatic-speech-recognition', 'onnx-community/moonshine-tiny-ONNX', {
        device:'wasm',
        dtype:'q8',
      });
    }
    self.postMessage({stage:'recognizing'});

    const phrases = [];
    const maxChunkSamples = 30 * 16000;
    for (let start = 0; start < samples.length; start += maxChunkSamples) {
      const chunk = samples.subarray(start, start + maxChunkSamples);
      const maxNewTokens = Math.max(12, Math.ceil(chunk.length / 16000) * 6);
      const {text} = await recognizer(chunk, {max_new_tokens:maxNewTokens});
      if (text.trim()) phrases.push(text.trim());
    }
    self.postMessage({text:phrases.join(' ')});
  } catch (error) {
    self.postMessage({error:error?.message || String(error)});
  }
};
