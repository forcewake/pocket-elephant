import test from 'node:test'
import assert from 'node:assert/strict'
import { openDB, report, drill, keywordSQL, meaningSQL, indexProjects } from '../src/db.js'

test('Count only active projects and recover exactly the records behind a count', async t => {
  const db = await openDB()
  t.after(() => db.close())
  assert.deepEqual((await report(db, 'overview')).rows, [
    { category: 'Engineering', total: 10, needs_review: 3 },
    { category: 'Operations', total: 2, needs_review: 0 }
  ])
  assert.equal((await report(db, 'active')).rows.length, 2)
  assert.equal((await report(db, 'review')).rows.length, 3)
  assert.equal((await drill(db, 'Engineering', true)).rows.length, 3)
  assert.equal((await drill(db, 'Operations', false)).rows.length, 2)
  assert.equal((await drill(db, 'Operations', true)).rows.length, 0)
  assert.throws(() => report(db, 'constructor'), /Unknown report/)
  assert.equal((await db.query(keywordSQL, ['noisy CI failures'])).rows.length, 0)
  assert.equal((await db.query(keywordSQL, ['supplier invoice'])).rows[0].title, 'Invoice matching')
  const fake = async text => [text.includes('invoice') ? 1 : 0, 1, ...Array(382).fill(0)]
  await indexProjects(db, fake)
  assert.equal((await db.query(meaningSQL, [JSON.stringify(await fake('invoice'))])).rows[0].title, 'Invoice matching')
})
