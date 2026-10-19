import { signOut } from '@/app/login/actions'

// Drop this into the site's nav or footer.
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  )
}
