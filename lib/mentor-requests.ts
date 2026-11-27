export const mentorTopics = [
  { value: 'frontend', label: 'Frontend' },
  { value: 'backend', label: 'Backend' },
  { value: 'ai-ml', label: 'AI / ML' },
  { value: 'data', label: 'Data' },
  { value: 'deployment', label: 'Deployment' },
  { value: 'hardware', label: 'Hardware' },
  { value: 'design', label: 'Design' },
  { value: 'git', label: 'Git' },
  { value: 'general', label: 'General' },
] as const

export type MentorTopic = (typeof mentorTopics)[number]['value']
export type MentorRequestStatus = 'open' | 'claimed' | 'resolved' | 'cancelled'
export type MentorLocationKind = 'table' | 'link'

export const mentorStatusLabels: Record<MentorRequestStatus, string> = {
  open: 'Waiting for a mentor',
  claimed: 'Mentor assigned',
  resolved: 'Resolved',
  cancelled: 'Cancelled',
}

export type MentorQueueRequest = {
  id: string
  topic_tags: MentorTopic[]
  description: string
  created_at: string
}

export type ClaimedMentorRequest = MentorQueueRequest & {
  location_kind: MentorLocationKind
  location: string
  claimed_at: string
}

export type HackerMentorRequest = MentorQueueRequest & {
  location_kind: MentorLocationKind
  location: string
  status: MentorRequestStatus
  claimed_at: string | null
  resolved_at: string | null
  cancelled_at: string | null
  mentor_name: string | null
  rating: number | null
}

export type MentorProfile = {
  display_name: string
  skill_tags: MentorTopic[]
  available: boolean
}

export type MentorQueue = {
  profile: MentorProfile | null
  open_requests: MentorQueueRequest[]
  claimed_requests: ClaimedMentorRequest[]
}

export type MentorRequestSummary = {
  open_count: number
  oldest_open_seconds: number | null
  median_wait_seconds: number | null
  mentors: {
    user_id: string
    display_name: string
    available: boolean
    active_count: number
    resolved_count: number
  }[]
}

export function mentorPageForRole(role: unknown) {
  if (role === 'mentor') return '/mentor'
  if (role === 'organizer' || role === 'admin') return '/mentor/summary'
  return '/mentor-request'
}

export function mentorTopicLabel(value: MentorTopic) {
  return mentorTopics.find((topic) => topic.value === value)?.label ?? value
}

export function mentorTeamLink(value: string): string | null {
  if (!value.startsWith('https://')) return null
  try {
    const url = new URL(value)
    if (!url.hostname || url.protocol !== 'https:' || url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}

const eventTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export function formatMentorTime(value: string) {
  return eventTime.format(new Date(value))
}
