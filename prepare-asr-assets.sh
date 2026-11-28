#!/bin/sh
set -eu

runtime=ich-gcp/asr-runtime
model=onnx-community/moonshine-tiny-ONNX
revision=a6da1241cd305dcd64eab1edbd615f2bb9aabb95
transformers_version=4.3.2
onnx_version=1.31.0-dev.20260914-8d85527a0
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
mkdir -p "$scratch/runtime/models/$model/onnx"

fetch() {
  curl --fail --silent --show-error --location --retry 2 --connect-timeout 10 --max-time 90 "$1" -o "$2" || {
    printf '%s\n' "Could not download $1" >&2
    return 1
  }
}

fetch "https://registry.npmjs.org/@huggingface/transformers/-/transformers-$transformers_version.tgz" "$scratch/transformers.tgz"
fetch "https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-$onnx_version.tgz" "$scratch/onnx.tgz"
tar -xOzf "$scratch/transformers.tgz" package/dist/transformers.web.min.js > "$scratch/runtime/transformers.js"
tar -xOzf "$scratch/transformers.tgz" package/LICENSE > "$scratch/runtime/LICENSE-transformers.txt"
for file in ort-wasm-simd-threaded.mjs ort-wasm-simd-threaded.wasm; do
  tar -xOzf "$scratch/onnx.tgz" "package/dist/$file" > "$scratch/runtime/$file"
done
fetch "https://cdn.jsdelivr.net/gh/microsoft/onnxruntime@v1.22.0/LICENSE" "$scratch/runtime/LICENSE-onnxruntime.txt"

for file in README.md config.json generation_config.json preprocessor_config.json tokenizer.json tokenizer_config.json   onnx/encoder_model_quantized.onnx onnx/decoder_model_merged_quantized.onnx; do
  fetch "https://huggingface.co/$model/resolve/$revision/$file" "$scratch/runtime/models/$model/$file"
done

mkdir -p "$runtime"
cp -R "$scratch/runtime/." "$runtime/"
