import type { Application, ApplicationReceipt, ApplicationRepository, StoredApplication } from './hackathon-application'

const endpoint = '/api/application'
let lastResume: File | null = null
let loading: Promise<Application | ApplicationReceipt | null> | null = null

async function readResult(response: Response): Promise<StoredApplication | ApplicationReceipt | null> {
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not reach the application service. Please try again.')
  return result.application
}

async function restore(stored: StoredApplication): Promise<Application> {
  let resume: File | null = null
  if (stored.resume) {
    const response = await fetch(`${endpoint}?resume=1`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Your résumé could not be retrieved. Reload to try again.')
    resume = new File([await response.blob()], stored.resume.name, { type: stored.resume.type, lastModified: stored.resume.lastModified })
  }
  lastResume = resume
  return { ...stored, resume }
}

async function write(application: Application, action: 'save' | 'submit') {
  const body = new FormData()
  body.set('action', action)
  body.set('responses', JSON.stringify(application.responses))
  if (application.resume && application.resume !== lastResume) body.set('resume', application.resume)
  const stored = await readResult(await fetch(endpoint, { method: 'POST', body }))
  if (!stored) throw new Error('The application service did not return your application. Please reload.')
  lastResume = stored.status === 'draft' ? application.resume : null
  return stored
}

async function load(): Promise<Application | ApplicationReceipt | null> {
  lastResume = null
  const stored = await readResult(await fetch(endpoint, { cache: 'no-store' }))
  return stored?.status === 'draft' ? restore(stored) : stored
}

export const apiApplicationRepository: ApplicationRepository = {
  load() {
    if (!loading) loading = load().finally(() => { loading = null })
    return loading
  },
  async saveDraft(application) { await write(application, 'save') },
  async submit(application) {
    const receipt = await write(application, 'submit')
    if (receipt.status !== 'submitted') throw new Error('Could not confirm submission. Reload to check your application.')
    return receipt
  },
}
