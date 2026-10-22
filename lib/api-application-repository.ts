import type { ApplicationRecord, ApplicationRepository } from './application'
import type { StoredApplication } from './server/application-database'
import { browserApplicationRepository } from './browser-application-repository'

const endpoint = '/api/application'
let lastResume: File | null = null
let loading: Promise<ApplicationRecord | null> | null = null

async function readResult(response: Response): Promise<StoredApplication | null> {
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not reach the local application database. Please try again.')
  return result.application
}

async function restore(stored: StoredApplication | null): Promise<ApplicationRecord | null> {
  if (!stored) return null
  let resume: File | null = null
  if (stored.resume) {
    const response = await fetch(`${endpoint}?resume=1`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Your résumé could not be retrieved. Reload to try again.')
    resume = new File([await response.blob()], stored.resume.name, { type: stored.resume.type, lastModified: stored.resume.lastModified })
  }
  lastResume = resume
  return { ...stored, resume }
}

async function write(application: ApplicationRecord, action: 'save' | 'submit') {
  const body = new FormData()
  body.set('action', action)
  body.set('responses', JSON.stringify(application.responses))
  // Text autosaves do not repeatedly upload an unchanged résumé.
  if (application.resume && application.resume !== lastResume) body.set('resume', application.resume)
  const stored = await readResult(await fetch(endpoint, { method: 'POST', body }))
  if (!stored) throw new Error('The database did not return your application. Please reload.')
  lastResume = application.resume
  return { ...stored, resume: application.resume }
}

async function load(): Promise<ApplicationRecord | null> {
  const stored = await readResult(await fetch(endpoint, { cache: 'no-store' }))
  if (stored) return restore(stored)
  // Import the previous browser-only prototype once. Server records always win.
  try { if (localStorage.getItem('hookem-sqlite-imported') === '1') return null } catch { /* Browser backup storage is optional. */ }
  const legacy = await browserApplicationRepository.load().catch(() => null)
  if (!legacy) return null
  const imported = await write({ ...legacy, status: 'draft' }, legacy.status === 'submitted' ? 'submit' : 'save')
  try { localStorage.setItem('hookem-sqlite-imported', '1') } catch { /* The database still owns the imported record. */ }
  return imported
}

export const apiApplicationRepository: ApplicationRepository = {
  load() {
    // React development mode may mount twice; share initial session creation.
    if (!loading) loading = load().finally(() => { loading = null })
    return loading
  },
  async saveDraft(application) {
    await browserApplicationRepository.saveDraft(application).catch(() => {})
    await write(application, 'save')
  },
  async submit(application) {
    const result = await write(application, 'submit')
    await browserApplicationRepository.submit(application).catch(() => {})
    return result
  },
}
