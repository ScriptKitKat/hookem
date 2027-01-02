import type { ApplicationRecord as LegacyRecord } from './application.ts'

export const experienceOptions = ['Beginner', 'Intermediate', 'Advanced'] as const
export const hackathonOptions = ['1', '2', '3+'] as const
export const yesNoOptions = ['Yes', 'No'] as const

export const applicationLabels = {
  firstName: 'First Name',
  lastName: 'Last Name',
  email: 'University / School Email',
  personalEmail: 'Personal Email',
  phone: 'Phone number',
  age: 'Age',
  major: 'Major / Field of Study',
  school: 'School',
  experience: 'How would you describe your technical experience level?',
  hackathons: 'How many hackathons have you been to?',
  github: 'GitHub URL',
  linkedin: 'LinkedIn URL',
  aiAnswer: 'In 2–3 sentences, what excites you most about building in AI right now?',
  hotTake: 'What’s your hottest take in 15 words?',
  conduct: 'I have read and agree to the MLH Code of Conduct.',
  sponsorSharing: 'Do you authorize Hook ’Em Hacks to share your registration information (including contact details and resume, if provided) with event sponsors for recruiting, networking, and sponsor-related opportunities?',
  mlhTerms: 'I authorize to share my application/registration information with Major League Hacking for event administration, ranking, and MLH administration in-line with the MLH Privacy Policy. I further agree to the terms of both the MLH Contest Terms and Conditions and the MLH Privacy Policy.',
  mlhEmails: 'I authorize MLH to send me occasional emails about relevant events, career opportunities, and community announcements.',
  liability: 'I acknowledge that participation in Hook ’Em Hacks is voluntary and that I assume all risks associated with attendance. I release the event organizers, sponsors, and venue from liability for personal injury, property damage, or loss arising from my participation.',
  likeness: 'I grant Hook ’Em Hacks permission to photograph, record, and use my likeness in event media, promotional materials, and future marketing content.',
  accessibility: 'Do you require any accessibility accommodations to fully participate in the event?',
}

const emptyResponses = {
  firstName: '', lastName: '', email: '', personalEmail: '', phone: '', age: '', major: '', school: '', schoolOther: '',
  experience: '', hackathons: '', github: '', linkedin: '', aiAnswer: '', hotTake: '',
  conduct: false, sponsorSharing: false, mlhTerms: false, liability: false,
  mlhEmails: '', likeness: '', accessibility: '',
}

export type Responses = typeof emptyResponses
export type Application = Omit<LegacyRecord, 'responses' | 'status' | 'submittedAt'> & {
  responses: Responses
  status: 'draft'
  submittedAt: null
}
export type ApplicationReceipt = { status: 'submitted'; submittedAt: string }
export type ResumeInfo = { name: string; type: string; size: number; lastModified: number }
export type StoredApplication = Omit<Application, 'resume'> & { resume: ResumeInfo | null }
export type ApplicationRepository = {
  load(): Promise<Application | ApplicationReceipt | null>
  saveDraft(application: Application): Promise<void>
  submit(application: Application): Promise<ApplicationReceipt>
}

export const resumeByteLimit = 4 * 1024 * 1024
const fieldLimits: Record<string, number> = { email: 254, personalEmail: 254, aiAnswer: 4000, hotTake: 500, github: 500, linkedin: 500, age: 3 }
const choices: Partial<Record<keyof Responses, readonly string[]>> = {
  experience: experienceOptions, hackathons: hackathonOptions,
  mlhEmails: yesNoOptions, likeness: yesNoOptions, accessibility: yesNoOptions,
}

export function readResponses(value: unknown): Responses | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  // Drafts saved before personal email was introduced have no such key.
  const input: Record<string, unknown> = { personalEmail: '', ...value }
  for (const [key, defaultValue] of Object.entries(emptyResponses)) {
    const field = input[key]
    if (typeof defaultValue === 'boolean') {
      if (typeof field !== 'boolean') return null
    } else if (typeof field !== 'string' || field.length > (fieldLimits[key] ?? 200) ||
      (field && choices[key as keyof Responses] && !choices[key as keyof Responses]?.includes(field))) {
      return null
    }
  }
  return Object.fromEntries(Object.keys(emptyResponses).map(key => [
    key, typeof input[key] === 'string' ? input[key].trim() : input[key],
  ])) as Responses
}

export function createApplication(): Application {
  return {
    version: 1, id: crypto.randomUUID(), event: '2027', status: 'draft',
    responses: { ...emptyResponses }, resume: null, updatedAt: new Date().toISOString(), submittedAt: null,
  }
}

export function schoolName(responses: Responses) {
  return responses.school === 'Other' ? responses.schoolOther : responses.school
}

function profileUrl(value: string, domain: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && [domain, 'www.' + domain].includes(url.hostname) &&
      !url.username && !url.password && !url.port && url.pathname.split('/').some(Boolean)
  } catch { return false }
}

export function validEmail(address: string) {
  const [local, domain, extra] = address.split('@')
  if (extra !== undefined || !local || !domain || local.length > 64 || address.length > 254) return false
  if (!local.split('.').every(part => /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(part))) return false
  return /\.[a-z]{2,63}$/i.test(domain) &&
    domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
}

export function validateResponses(r: Responses): string | null {
  if (![r.firstName, r.lastName, r.phone, r.major, schoolName(r), r.aiAnswer, r.hotTake].every(value => value.trim())) {
    return 'Complete the required personal information and written answers.'
  }
  const email = r.email.trim()
  if (!validEmail(email) || !/\.(?:edu|ca|(?:ac|edu)\.[a-z]{2,63})$/i.test(email.split('@')[1])) {
    return 'Enter a valid university email ending in .edu, .ca, .ac.* or .edu.* (for example, name@school.ac.uk).'
  }
  if (r.personalEmail?.trim() && !validEmail(r.personalEmail.trim())) return 'Enter a valid personal email address or leave it blank.'
  if (!/^\d{1,3}$/.test(r.age) || Number(r.age) < 1 || Number(r.age) > 120) return 'Enter your age in years.'
  if (!r.experience || !r.hackathons) return 'Choose your experience level and number of hackathons.'
  if (r.github && !profileUrl(r.github, 'github.com')) return 'Enter a GitHub profile URL beginning with https://github.com/.'
  if (r.linkedin && !profileUrl(r.linkedin, 'linkedin.com')) return 'Enter a LinkedIn profile URL beginning with https://www.linkedin.com/.'
  if (wordCount(r.hotTake) > 15) return 'Keep your hot take to 15 words or fewer.'
  if (!r.conduct || !r.mlhTerms || !r.liability) return 'Accept the Code of Conduct, MLH terms, and liability waiver.'
  if (!r.mlhEmails || !r.likeness || !r.accessibility) return 'Select Yes or No for MLH emails, photo permission, and accommodations.'
  return null
}

export function wordCount(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length
}

export function validateResume(file: File) {
  return !file.name.toLowerCase().endsWith('.pdf') || file.type !== 'application/pdf' ||
    file.size === 0 || file.size > resumeByteLimit || file.name.length > 255
    ? 'Choose a nonempty PDF résumé up to 4 MB.' : null
}
