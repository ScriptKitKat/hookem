'use client'

import { useFormStatus } from 'react-dom'
import { signOut } from '@/app/login/actions'

function SignOutSubmit({ className }: { className?: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  )
}

export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOut}>
      <SignOutSubmit className={className} />
    </form>
  )
}