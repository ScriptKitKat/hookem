'use server'

import { revalidatePath } from 'next/cache'
import { mentorPageForRole, mentorTeamLink, mentorTopics } from '@/lib/mentor-requests'
import { createClient } from '@/lib/supabase/server'

export type MentorActionState = { error?: string; message?: string }

function field(form: FormData, name: string) {
  const value = form.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

function selectedTags(form: FormData, name: string, max: number) {
  const tags = form.getAll(name)
  if (tags.length < 1 || tags.length > max || new Set(tags).size !== tags.length) return null
  return tags.every((tag) => mentorTopics.some((topic) => topic.value === tag)) ? tags : null
}

async function runMentorAction(
  path: '/mentor-request' | '/mentor',
  name: string,
  args: Record<string, unknown>,
  message: string,
): Promise<MentorActionState> {
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return { error: 'Sign in to continue.' }
    if (mentorPageForRole(user.app_metadata.role) !== path) {
      return { error: 'Your account cannot perform this action.' }
    }

    const { error } = await client.rpc(name, args)
    if (error?.code === '23505' && name === 'submit_mentor_request') {
      return { error: 'You already have an active request. Wait for it to finish or cancel it.' }
    }
    if (error?.code === 'P0001') {
      return { error: 'This request has already changed. The page will refresh shortly.' }
    }
    if (error?.code === '42501') {
      if (name === 'claim_mentor_request' && error.message === 'Set your profile to available before claiming a request.') {
        return { error: error.message }
      }
      return { error: 'Your account cannot perform this action.' }
    }
    if (error) return { error: 'The change could not be saved. Try again.' }

    revalidatePath(path)
    return { message }
  } catch {
    return { error: 'The change could not be saved. Try again.' }
  }
}

export async function submitMentorRequest(_previous: MentorActionState, form: FormData): Promise<MentorActionState> {
  const topics = selectedTags(form, 'topics', 3)
  const description = field(form, 'description')
  const locationKind = field(form, 'locationKind')
  const location = field(form, 'location')

  if (!topics) return { error: 'Choose one to three topics.' }
  if (!description || description.length > 500) return { error: 'Enter a description of up to 500 characters.' }

  let meetingPoint = location
  if (locationKind === 'link') {
    meetingPoint = mentorTeamLink(location) ?? ''
    if (!meetingPoint || meetingPoint.length > 500) return { error: 'Enter a valid HTTPS team link.' }
  } else if (locationKind !== 'table' || !location || location.length > 40) {
    return { error: 'Enter a table number of up to 40 characters.' }
  }

  return runMentorAction('/mentor-request', 'submit_mentor_request', {
    p_topics: topics,
    p_description: description,
    p_location_kind: locationKind,
    p_location: meetingPoint,
  }, 'Request submitted.')
}

export async function saveMentorProfile(_previous: MentorActionState, form: FormData): Promise<MentorActionState> {
  const name = field(form, 'displayName')
  const skills = selectedTags(form, 'skills', mentorTopics.length)
  if (!name || name.length > 80) return { error: 'Enter a display name of up to 80 characters.' }
  if (!skills) return { error: 'Choose at least one skill.' }

  return runMentorAction('/mentor', 'save_mentor_profile', {
    p_name: name,
    p_skills: skills,
    p_available: form.get('available') === 'on',
  }, 'Profile saved.')
}

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function updateMentorRequest(_previous: MentorActionState, form: FormData): Promise<MentorActionState> {
  const requestId = field(form, 'requestId')
  const action = field(form, 'intent')
  if (!requestIdPattern.test(requestId)) return { error: 'This request could not be identified.' }

  if (action === 'claim') {
    return runMentorAction('/mentor', 'claim_mentor_request', { p_request_id: requestId }, 'Request claimed.')
  }
  if (action === 'resolve' || action === 'release') {
    const message = action === 'resolve' ? 'Request resolved.' : 'Request returned to the queue.'
    return runMentorAction('/mentor', 'change_mentor_request', { p_request_id: requestId, p_action: action }, message)
  }
  if (action === 'cancel') {
    return runMentorAction('/mentor-request', 'change_mentor_request', {
      p_request_id: requestId, p_action: action,
    }, 'Request cancelled.')
  }
  return { error: 'Choose a request action.' }
}

export async function rateMentorRequest(_previous: MentorActionState, form: FormData): Promise<MentorActionState> {
  const requestId = field(form, 'requestId')
  const rating = Number(field(form, 'rating'))
  if (!requestIdPattern.test(requestId)) return { error: 'This request could not be identified.' }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Choose a rating from 1 to 5.' }

  return runMentorAction('/mentor-request', 'rate_mentor_request', {
    p_request_id: requestId,
    p_rating: rating,
  }, 'Rating saved.')
}
