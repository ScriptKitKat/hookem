export const agreementTopics = [
  'Rules and code of conduct',
  'Privacy and data use',
  'Photo release',
  'Liability waiver',
] as const

export type ApplicationResponses = {
  name: string
  email: string
  phone: string
  school: string
  graduationYear: string
  major: string
  answer: string
  agreements: string[]
}

export type ApplicationRecord = {
  version: 1
  id: string
  event: '2027'
  status: 'draft' | 'submitted'
  responses: ApplicationResponses
  resume: File | null
  updatedAt: string
  submittedAt: string | null
}

// Replace the browser implementation with authenticated API calls later.
// The server must validate ownership, responses, and transitions independently.
export interface ApplicationRepository {
  load(): Promise<ApplicationRecord | null>
  saveDraft(application: ApplicationRecord): Promise<void>
  submit(application: ApplicationRecord): Promise<ApplicationRecord>
}

export function createApplication(): ApplicationRecord {
  return {
    version: 1,
    id: crypto.randomUUID(),
    event: '2027',
    status: 'draft',
    responses: {
      name: '', email: '', phone: '', school: '', graduationYear: '', major: '',
      answer: '', agreements: [],
    },
    resume: null,
    updatedAt: new Date().toISOString(),
    submittedAt: null,
  }
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

export function validateApplication(application: ApplicationRecord): string | null {
  const { responses, resume } = application
  if (application.status !== 'draft') return 'This application has already been submitted.'
  if (Object.entries(responses).some(([key, value]) => key !== 'agreements' && typeof value === 'string' && !value.trim())) {
    return 'Complete all required fields before submitting.'
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(responses.email.trim())) return 'Enter a valid email address.'
  if (!/^\d{4}$/.test(responses.graduationYear)) return 'Enter a four-digit graduation year.'
  if (wordCount(responses.answer) > 200) return 'Keep your short answer to 200 words or fewer.'
  if (!resume || resume.size === 0) return 'Attach your résumé before submitting.'
  if (!resume.name.toLowerCase().endsWith('.pdf') || resume.type !== 'application/pdf') return 'Choose a PDF résumé.'
  if (resume.size > 5 * 1024 * 1024) return 'Choose a résumé smaller than 5 MB.'
  if (!agreementTopics.every(topic => responses.agreements.includes(topic))) return 'Check each agreement before submitting.'
  return null
}
