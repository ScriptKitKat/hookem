'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export type AuthState = { error?: string; message?: string }

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    return { error: 'Enter your email and password.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { error: 'That email and password don’t match. Check them and try again.' }
  }

  redirect('/announcements')
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  // Signup is off unless SIGNUP_ENABLED=true. Checked here on the server,
  // so hiding the button isn't the only thing stopping people.
  if (process.env.SIGNUP_ENABLED !== 'true') {
    return { error: 'Signup is closed. Sign in with the details we sent you.' }
  }

  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    return { error: 'Enter an email and a password.' }
  }
  if (password.length < 8) {
    return { error: 'Use a password with at least 8 characters.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({ email, password })

  if (error) {
    return { error: 'We couldn’t create that account. Check your details and try again.' }
  }

  return { message: 'Check your email for a link to confirm your account, then sign in.' }
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
