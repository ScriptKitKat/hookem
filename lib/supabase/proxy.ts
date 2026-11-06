import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Pages anyone can open without signing in.
// To make the resources page public, add '/resources' to this list.
const PUBLIC_PATHS = ['/2027', '/hacktoberfest', '/login', '/auth', '/forgot-password', '/reset-password']

function isPublic(pathname: string) {
  return pathname === '/' || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export async function updateSession(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  // Fail closed: if auth isn't configured, nobody gets into the site.
  if (!url || !key) {
    if (pathname === '/' || pathname === '/2027' || pathname === '/hacktoberfest') {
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

  if (!user && !isPublic(pathname)) {
    const loginUrl = new URL('/login', request.url)
    if (pathname === '/apply') loginUrl.searchParams.set('next', '/apply')
    const redirect = NextResponse.redirect(loginUrl)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }

  if (user && pathname === '/login') {
    const redirect = NextResponse.redirect(new URL(searchParams.get('next') === '/apply' ? '/apply' : '/', request.url))
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }

  return response
}
