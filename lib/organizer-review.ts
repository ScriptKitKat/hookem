import type { ApplicationResponses } from './application'

export const reviewDecisions = ['accepted', 'waitlisted', 'rejected'] as const
export type ReviewDecision = typeof reviewDecisions[number]
export const decisionLabels = { accepted: 'Accepted', waitlisted: 'Waitlisted', rejected: 'Rejected' }

export type ReviewSummary = {
  id: string
  name: string
  email: string
  school: string
  submittedAt: string
  decision: ReviewDecision | null
  reviewedAt: string | null
  revision: number
}

export type ReviewApplication = ReviewSummary & {
  responses: ApplicationResponses
  resume: { name: string; size: number } | null
  reviewer: string | null
}
