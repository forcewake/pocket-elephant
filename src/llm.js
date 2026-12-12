const model = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC'
const intents = ['overview', 'review', 'active', 'other']
const schema = JSON.stringify({
  type: 'object',
  properties: { intent: { type: 'string', enum: intents } },
  required: ['intent'],
  additionalProperties: false,
})

const instructions = `Classify a question about projects. Choose the single matching report.
overview: counts of active projects AND those needing review, grouped by category.
active: counts of active projects per category, without review counts.
review: a list of projects needing review.
other: anything else, including requests about costs, dates or individual categories.
Return only a JSON object with the intent. Examples:
How many active projects do we have, and how many need review by category? => {"intent":"overview"}
List projects waiting for review. => {"intent":"review"}
How many active projects are in each category? => {"intent":"active"}
How many completed projects are in each category? => {"intent":"other"}`

let engine
let busy = false

async function load(progress) {
  progress('Checking WebGPU support…', 0)
  const gpu = globalThis.navigator?.gpu
  if (!gpu) throw new Error('Local suggestions need WebGPU. You can still select a report.')
  const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null)
  if (!adapter?.features.has('shader-f16')) {
    throw new Error('This model needs a WebGPU adapter with shader-f16 support. Select a report instead.')
  }

  progress('Loading WebLLM…', 0)
  try {
    const { CreateMLCEngine } = await import('@mlc-ai/web-llm')
    let loaded = 0
    return await CreateMLCEngine(model, {
      initProgressCallback: ({ progress: fraction, text }) => {
        // The download and GPU loading stages report separate 0–1 fractions.
        const fetching = text.startsWith('Fetching param')
        const amount = Math.max(0, Math.min(1, fraction || 0))
        const next = fetching ? amount * 0.7 : 0.7 + amount * 0.2
        if (amount > 0) loaded = Math.max(loaded, next)
        progress(fetching ? 'Downloading the model…' : 'Loading the local model…', loaded)
      },
    })
  } catch (cause) {
    throw new Error('Could not load the local model. Check your connection and available memory, or select a report.', { cause })
  }
}

// Treat the model output as untrusted. No free-form text reaches the report code.
function readIntent(content) {
  try {
    // WebLLM can prepend an empty thinking block even with thinking disabled.
    const value = JSON.parse(content.replace(/^\s*<think>\s*<\/think>\s*/, ''))
    if (Object.keys(value).length === 1 && intents.includes(value.intent)) return value.intent
  } catch {
    // An incomplete or malformed answer cannot select a report.
  }
  return 'other'
}

/**
 * Suggest one fixed report or return "other". The UI decides when to run it.
 * Call on demand. The first call loads model files and reports progress from 0 to 1.
 */
export async function suggest(question, onProgress = () => {}) {
  const text = typeof question === 'string' ? question.trim() : ''
  if (!text) throw new Error('Enter a question about projects.')
  if (text.length > 300) throw new Error('Please shorten your question to 300 characters or fewer.')
  if (busy) throw new Error('A suggestion is already in progress.')

  busy = true
  try {
    engine ??= await load(onProgress)
    onProgress('Choosing a report on this device…', 0.95)
    let reply
    try {
      reply = await engine.chat.completions.create({
        messages: [{ role: 'system', content: instructions }, { role: 'user', content: text }],
        temperature: 0,
        max_tokens: 32,
        response_format: { type: 'json_object', schema },
        extra_body: { enable_thinking: false },
      })
    } catch (cause) {
      await engine.unload().catch(() => {})
      engine = undefined
      throw new Error('The local model stopped. Try again or select a report.', { cause })
    }
    onProgress('Finished', 1)
    return readIntent(reply?.choices?.[0]?.message?.content)
  } finally {
    busy = false
  }
}
