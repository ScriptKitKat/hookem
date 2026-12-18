import { cache } from 'react'
import { createClient } from './server'

export const hasSignedInUser = cache(async () => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return false
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    return Boolean(user && !user.is_anonymous)
  } catch {
    return false
  }
})
