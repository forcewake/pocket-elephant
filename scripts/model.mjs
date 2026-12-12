import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'

const revision = '751bff37182d3f1213fa05d7196b954e230abad9'
const repo = 'https://huggingface.co/Xenova/all-MiniLM-L6-v2'
const checksums = {
  'config.json': '7135149f7cffa1a573466c6e4d8423ed73b62fd2332c575bf738a0d033f70df7',
  'tokenizer.json': 'da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0',
  'tokenizer_config.json': '9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3',
  'onnx/model_quantized.onnx': 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
}

const encoder = new URL('../public/encoder/', import.meta.url)
const ort = new URL('../public/ort/', import.meta.url)
const modules = new URL('../node_modules/', import.meta.url)
await mkdir(new URL('onnx/', encoder), { recursive: true })
await mkdir(ort, { recursive: true })

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

for (const [file, hash] of Object.entries(checksums)) {
  const target = new URL(file, encoder)
  try {
    if (sha256(await readFile(target)) === hash) continue
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  console.log(`Fetching ${file}…`)
  const response = await fetch(`${repo}/resolve/${revision}/${file}`, {
    signal: AbortSignal.timeout(120_000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} while downloading ${file}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (sha256(bytes) !== hash) throw new Error(`SHA-256 mismatch for ${file}`)
  await writeFile(target, bytes)
}

// Transformers.js ships the standard Apache 2.0 text, also used by this model.
await copyFile(new URL('@huggingface/transformers/LICENSE', modules), new URL('LICENSE.txt', encoder))
await writeFile(new URL('CREDITS.txt', encoder), `all-MiniLM-L6-v2 by Sentence Transformers
https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2
Quantized ONNX conversion by Xenova, distributed here unchanged
${repo}/tree/${revision}
Apache License 2.0 (see LICENSE.txt)
`)

for (const file of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  await copyFile(new URL(`onnxruntime-web/dist/${file}`, modules), new URL(file, ort))
}

// Keep the bundled font licences and dependency notices alongside the site.
const notices = ['@fontsource-variable/bricolage-grotesque', '@fontsource-variable/dm-sans',
  '@electric-sql/pglite', '@electric-sql/pglite-pgvector', '@mlc-ai/web-llm', '@huggingface/transformers']
const documents = await Promise.all(notices.map(async name =>
  name + '\n\n' + await readFile(new URL(name + '/LICENSE', modules), 'utf8')))
documents.push('ONNX Runtime Web\n\nMIT License\n\nCopyright (c) Microsoft Corporation\n\n' +
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\n' +
  'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\n' +
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.')
await writeFile(new URL('notices.txt', ort), documents.join('\n\n--------\n\n'))
