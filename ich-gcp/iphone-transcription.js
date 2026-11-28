let worker;
let prepared = false;

export async function isRecognitionCached() {
  try {
    if (!await caches.has('transformers-cache')) return false;
    const cache = await caches.open('transformers-cache');
    const model = new URL('./asr-runtime/models/onnx-community/moonshine-tiny-ONNX/', import.meta.url);
    const files = [
      'config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json',
      'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx',
    ];
    const matches = await Promise.all(files.map(file => cache.match(new URL(file, model))));
    return matches.every(Boolean);
  } catch { return false; }
}

export async function prepareRecognition(signal, onStage) {
  if (!prepared) await requestWorker({prepare:true}, signal, onStage);
}

export async function transcribeAudio(blob, signal, onStage) {
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const context = new OfflineContext(1, 1, 16000);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  if (signal.aborted) throw new Error('Transcription cancelled');
  const samples = new Float32Array(decoded.length);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    const audio = decoded.getChannelData(channel);
    for (let index = 0; index < audio.length; index++) {
      samples[index] += audio[index] / decoded.numberOfChannels;
    }
  }

  return requestWorker({samples}, signal, onStage, [samples.buffer]);
}

function requestWorker(message, signal, onStage, transfer = []) {
  if (signal.aborted) return Promise.reject(new Error('Transcription cancelled'));
  worker ??= new Worker(new URL('./transcription-worker.js?v=3', import.meta.url), {type:'module'});
  const currentWorker = worker;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', fail);
      currentWorker.removeEventListener('message', receive);
      currentWorker.removeEventListener('error', fail);
    };
    const fail = cause => {
      cleanup();
      currentWorker.terminate();
      if (worker === currentWorker) {
        worker = undefined;
        prepared = false;
      }
      reject(new Error(typeof cause === 'string' ? cause : cause?.message || 'Transcription unavailable'));
    };
    const receive = ({data}) => {
      if (data.stage) onStage(data.stage, data.progress);
      else if (data.error) fail(data.error);
      else {
        prepared = true;
        cleanup();
        resolve(data.text);
      }
    };
    const timeout = setTimeout(fail, 120000);
    signal.addEventListener('abort', fail, {once:true});
    currentWorker.addEventListener('message', receive);
    currentWorker.addEventListener('error', fail, {once:true});
    try { currentWorker.postMessage(message, transfer); } catch { fail(); }
  });
}
