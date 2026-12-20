'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loginDestination } from '@/lib/auth-navigation'

export type AuthState = { error?: string; message?: string }

export async function loginWithGoogle(formData: FormData) {
  const next = loginDestination(formData.get('next'))
  const origin = (await headers()).get('origin')
  const failure = `/login?error=google&next=${encodeURIComponent(next)}`
  // Google can create accounts on first sign-in.
  if (!origin || origin === 'null' || process.env.SIGNUP_ENABLED === 'false') redirect(failure)

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: new URL('/auth/callback', origin).href },
  })
  if (error || !data.url) redirect(failure)

  const store = await cookies()
  store.set('hookem-google-next', next, {
    httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'),
    path: '/auth/callback', maxAge: 600,
  })
  redirect(data.url)
}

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

  redirect(loginDestination(formData.get('next')))
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  // SIGNUP_ENABLED=false explicitly closes signup. Checked here on the server,
  // so hiding the button isn't the only thing stopping people.
  if (process.env.SIGNUP_ENABLED === 'false') {
    return { error: 'Signup is closed. Sign in with the details we sent you.' }
  }

  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const confirm = String(formData.get('confirm') ?? '')

  if (!email || !password) {
    return { error: 'Enter an email and a password.' }
  }
  if (password.length < 8) {
    return { error: 'Use a password with at least 8 characters.' }
  }
  if (password !== confirm) {
    return { error: 'The two passwords don’t match.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({ email, password })

  if (error) {
    return { error: 'We couldn’t create that account. Check your details and try again.' }
  }

  const destination = loginDestination(formData.get('next'))
  if (data.session) redirect(destination)
  if (destination !== '/') {
    const cookieStore = await cookies()
    cookieStore.set('hookem-signup-next', destination, {
      httpOnly: true, sameSite: 'lax', path: '/auth/confirm', maxAge: 60 * 60,
    })
  }

  return { message: 'Check your email for a link to confirm your account, then sign in.' }
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}

export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()

  if (!email) {
    return { error: 'Enter the email you signed up with.' }
  }

  try {
    const supabase = await createClient()
    const result = await Promise.race([
      supabase.auth.resetPasswordForEmail(email),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timed out waiting for Supabase')), 15000),
      ),
    ])

    if (result.error) {
      console.error('Password reset request failed:', result.error.message)
      if (result.error.status === 429) {
        return {
          error: 'Too many reset emails were requested. Wait about an hour and try again.',
        }
      }
    }
  } catch (err) {
    console.error('Password reset request failed:', err)
    return { error: 'We couldn’t send the email right now. Try again in a minute.' }
  }

  // Same answer whether or not the email has an account, so this form
  // can't be used to find out who is registered.
  return {
    message:
      'If that email has an account, we sent a link to reset the password. Check your inbox and spam folder.',
  }
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get('password') ?? '')
  const confirm = String(formData.get('confirm') ?? '')

  if (password.length < 8) {
    return { error: 'Use a password with at least 8 characters.' }
  }
  if (password !== confirm) {
    return { error: 'The two passwords don’t match.' }
  }

  const supabase = await createClient()

  // The reset link signs the person in. If that session is gone, the link has really expired.
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'This reset link has expired or was already used. Request a new one.' }
  }

  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    console.error('Password update failed:', error.code, error.message)
    if (error.code === 'same_password') {
      return { error: 'Choose a different password from your current one.' }
    }
    if (error.code === 'weak_password') {
      return { error: 'That password is too easy to guess. Try a longer or less common one.' }
    }
    return { error: 'We couldn’t update your password. Try again, or request a new reset link.' }
  }

  redirect('/')
}
