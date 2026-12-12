import { PGlite } from '@electric-sql/pglite'
import { vector } from '@electric-sql/pglite-pgvector'
import { projects } from './data.js'

export const keywordSQL = `SELECT title, description
FROM projects
WHERE to_tsvector('english', title || ' ' || description)
   @@ plainto_tsquery('english', $1)
ORDER BY title`

export const meaningSQL = `SELECT title, description,
       1 - (embedding <=> $1::vector) AS similarity
FROM projects
WHERE embedding IS NOT NULL
ORDER BY embedding <=> $1::vector, title
LIMIT 3`

export const reports = {
  overview: `SELECT category, COUNT(*)::int AS total,
       (COUNT(*) FILTER (WHERE flagged))::int AS needs_review
FROM projects
WHERE status = 'active'
GROUP BY category
ORDER BY category`,
  active: `SELECT category, COUNT(*)::int AS total
FROM projects
WHERE status = 'active'
GROUP BY category
ORDER BY category`,
  review: `SELECT title, category
FROM projects
WHERE status = 'active' AND flagged
ORDER BY category, title`
}

export async function openDB() {
  const db = await PGlite.create({ extensions: { vector } })
  await db.exec(`CREATE EXTENSION vector;
    CREATE TABLE projects (
      title text PRIMARY KEY, description text, category text,
      status text, flagged boolean, embedding vector(384)
    )`)
  await db.transaction(async tx => {
    for (const row of projects) {
      await tx.query('INSERT INTO projects VALUES ($1, $2, $3, $4, $5, NULL)', row)
    }
  })
  return db
}

export async function indexProjects(db, embed) {
  for (const [title, description] of projects) {
    const vector = await embed(title + '. ' + description)
    await db.query('UPDATE projects SET embedding = $1 WHERE title = $2', [JSON.stringify(vector), title])
  }
}

export function report(db, key) {
  if (!Object.hasOwn(reports, key)) throw new Error('Unknown report')
  return db.query(reports[key])
}

export function drill(db, category, flaggedOnly) {
  return db.query(`SELECT title FROM projects
    WHERE status = 'active' AND category = $1 AND (NOT $2::boolean OR flagged)
    ORDER BY title`, [category, flaggedOnly])
}
