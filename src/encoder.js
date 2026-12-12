// Uncompressed length of the pinned ONNX file. A compressed response can
// lack Content-Length or report the smaller wire size.
const weightBytes = 22_972_370

// Progress is a percentage of model bytes, with 100 reserved for readiness.
export async function createEncoder(onProgress = () => {}) {
  onProgress(0)
  const { AutoTokenizer, AutoModel, env, mean_pooling } = await import('@huggingface/transformers')
  const base = new URL(import.meta.env.BASE_URL, self.location.origin)
  env.allowLocalModels = true
  env.allowRemoteModels = false
  env.localModelPath = base.href
  env.useBrowserCache = false
  env.useWasmCache = false
  env.fetch = (url, options) => fetch(url, { ...options, mode: 'same-origin' })

  const wasm = env.backends.onnx.wasm
  wasm.numThreads = 1
  wasm.wasmPaths = {
    mjs: new URL('ort/ort-wasm-simd-threaded.mjs', base).href,
    wasm: new URL('ort/ort-wasm-simd-threaded.wasm', base).href,
  }

  // Transformers.js 4.3.1 checks for tokenizer_config.json using a path.
  // For the model, use the absolute local URL above so a progress metadata
  // check cannot trigger a second download of the weights.
  let lastPercent = 0
  const [tokenizer, model] = await Promise.all([
    AutoTokenizer.from_pretrained(base.pathname + 'encoder'),
    AutoModel.from_pretrained('encoder', {
      device: 'wasm',
      dtype: 'q8',
      progress_callback({ status, file, loaded }) {
        if (status !== 'progress' || !file.endsWith('.onnx')) return
        const percent = Math.min(99, Math.floor(100 * loaded / weightBytes))
        if (percent > lastPercent) {
          lastPercent = percent
          onProgress(percent)
        }
      },
    }),
  ])
  onProgress(100)

  return async function embed(text) {
    const input = tokenizer(text, { truncation: true, max_length: 256 })
    const output = await model(input)
    try {
      const pooled = mean_pooling(output.last_hidden_state, input.attention_mask)
      return Array.from(pooled.normalize(2, -1).data)
    } finally {
      for (const tensor of Object.values(output)) tensor.dispose?.()
    }
  }
}
