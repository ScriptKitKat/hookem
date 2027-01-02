import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { loginDestination } from '@/lib/auth-navigation'

// Pages anyone can open without signing in.
// To make the resources page public, add '/resources' to this list.
const PUBLIC_PATHS = ['/2027', '/login', '/auth', '/forgot-password', '/reset-password']

function isPublic(pathname: string) {
  return pathname === '/' || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export async function updateSession(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl
  // Retired links should not prompt visitors to sign in.
  if (pathname === '/hacktoberfest' || pathname.startsWith('/hacktoberfest/')) {
    return new NextResponse('Not found', { status: 404 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  // Keep marketing accessible; fail closed for protected routes.
  if (!url || !key) {
    if (pathname === '/' || pathname === '/2027' || pathname.startsWith('/2027/')) {
      return NextResponse.next()
    }
    return new NextResponse(
      'Sign-in is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
      { status: 500 },
    )
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        )
      },
    },
  })

  // getUser() checks the session with Supabase, so a forged cookie won't pass.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  response.headers.set('Cache-Control', 'private, no-store')

  const hasOwnApiAuth = pathname === '/api/application' || pathname === '/api/organizer-review'
  if (!user && !isPublic(pathname) && !hasOwnApiAuth) {
    const loginUrl = new URL('/login', request.url)
    const destination = loginDestination(pathname)
    if (destination !== '/') loginUrl.searchParams.set('next', destination)
    const redirect = NextResponse.redirect(loginUrl)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }

  if (user && pathname === '/login') {
    const redirect = NextResponse.redirect(new URL(loginDestination(searchParams.get('next')), request.url))
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }

  return response
}
