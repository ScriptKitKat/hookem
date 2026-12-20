// Run with Node 22+ after the application migration. The SQLite source is read-only.
import { DatabaseSync } from 'node:sqlite'
import { createClient } from '@supabase/supabase-js'

const path = process.argv[2]
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!path || !url || !key) {
  throw new Error('Specify your SQLite path and configure the Supabase URL and server key.')
}
const target = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const source = new DatabaseSync(path, { readOnly: true })
let imported = 0
let skipped = 0

try {
  const rows = source.prepare(`
    select a.id, a.responses, a.resume_name, a.resume_type, a.resume_modified,
      a.resume_data, a.updated_at, a.submitted_at, r.decision, r.reviewer, r.reviewed_at, r.revision
    from applications a left join application_reviews r on r.application_id = a.id
    where a.status = 'submitted' order by a.submitted_at, a.id
  `)
  const history = source.prepare(`
    select previous_decision, decision, reviewer, reviewed_at
    from review_history where application_id = ? order by id
  `)
  for (const row of rows.iterate()) {
    const pdf = row.resume_data && Buffer.from(row.resume_data)
    const { error, data } = await target.rpc('import_legacy_application', {
      p_application: {
        id: row.id, responses: JSON.parse(row.responses), updated_at: row.updated_at,
        submitted_at: row.submitted_at, decision: row.decision, reviewer: row.reviewer,
        reviewed_at: row.reviewed_at, revision: row.revision,
        resume: pdf ? { name: row.resume_name, type: row.resume_type, size: pdf.length, lastModified: row.resume_modified } : null,
      },
      p_resume_base64: pdf?.toString('base64') ?? null,
      p_history: history.all(row.id),
    })
    if (error) throw new Error(`Import stopped at application ${row.id} (${error.code}). Imported ${imported} so far. Fix the error and rerun.`)
    if (data) imported++
    else skipped++
  }
  console.log(`Imported ${imported} submitted applications. ${skipped} already existed.`)
} finally {
  source.close()
}
