import { openDB, indexProjects, keywordSQL, meaningSQL, reports, report, drill } from './db.js'

let db
let embed
let indexing
const send = (type, fields = {}) => self.postMessage({ type, ...fields })

async function init() {
  db = await openDB()
  send('ready', { keywordSQL, meaningSQL, reports })
}

// A failed encoder download leaves text search and the reports usable.
async function encoder() {
  if (!indexing) {
    indexing = (async () => {
      const { createEncoder } = await import('./encoder.js')
      const encode = await createEncoder(percent => send('progress', { percent }))
      send('indexing')
      await indexProjects(db, encode)
      embed = encode
    })()
  }
  try { await indexing } catch (error) { indexing = undefined; throw error }
  return embed
}

self.onmessage = async ({ data: { type, id, query, key, category, flagged } }) => {
  try {
    if (type === 'search') {
      const words = await db.query(keywordSQL, [query])
      send('keywords', { id, rows: words.rows })
      const encode = await encoder()
      const v = await encode(query)
      const result = await db.query(meaningSQL, [JSON.stringify(v)])
      send('semantic', { id, rows: result.rows })
    } else if (type === 'report') {
      const result = await report(db, key)
      send('report', { id, key, rows: result.rows })
    } else if (type === 'drill') {
      const result = await drill(db, category, flagged)
      send('drill', { id, category, flagged, rows: result.rows })
    }
  } catch (error) {
    console.error(error)
    send('error', { id, operation: type })
  }
}
init().catch(error => {
  console.error(error)
  send('unavailable')
})
