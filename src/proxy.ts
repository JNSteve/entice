import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  hasAuthCookie,
  signedOutDestination,
  skipSessionCheck,
} from '@/lib/site-routing'

/**
 * Supabase session refresh (the @supabase/ssr `updateSession` pattern),
 * using the Next.js 16 `proxy` convention (renamed from `middleware`).
 *
 * Refreshes auth token cookies on every matched request and redirects
 * unauthenticated users to /login.
 *
 * The root is shared with the public website: anyone without a valid session
 * is shown the public home (the /home route) at `/`, and signed-in staff get
 * the dashboard there as before. The rules live in src/lib/site-routing.ts.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // An ordinary visitor or crawler at the root, with no session cookie at
  // all: serve the public home straight away, with no call to Supabase.
  if (
    skipSessionCheck(
      pathname,
      hasAuthCookie(request.cookies.getAll().map((c) => c.name))
    )
  ) {
    return NextResponse.rewrite(new URL('/home', request.url))
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: do not run code between createServerClient and
  // supabase.auth.getUser() — it can cause random logouts.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  // A dead session (e.g. a stale refresh token from a previous login) would
  // otherwise re-attempt refresh on every request, spamming auth errors in
  // both server and browser consoles. Clear the auth cookies once so the
  // browser stops presenting it.
  //
  // Only clear on a DEFINITIVE session failure (a 4xx auth error such as
  // refresh_token_not_found). A transient network/TLS hiccup surfaces as
  // AuthRetryableFetchError (status 0) — we must NOT wipe a valid session in
  // that case, or the user gets logged out mid-work on any blip.
  const err = authError as { name?: string; status?: number } | null
  const isDefiniteSessionFailure =
    !!err &&
    err.name !== 'AuthRetryableFetchError' &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  const staleAuthCookies =
    !user && isDefiniteSessionFailure
      ? request.cookies
          .getAll()
          .filter((c) => /^sb-.+-auth-token/.test(c.name))
      : []
  const clearStale = <T extends NextResponse>(res: T): T => {
    staleAuthCookies.forEach((c) => res.cookies.delete(c.name))
    return res
  }

  if (!user) {
    const destination = signedOutDestination(pathname)
    if (destination.kind === 'rewrite') {
      // A dead or expired session at the root: show the public home rather
      // than the sign-in page.
      return clearStale(
        NextResponse.rewrite(new URL(destination.path, request.url))
      )
    }
    if (destination.kind === 'redirect') {
      const url = request.nextUrl.clone()
      url.pathname = destination.path
      url.search = ''
      return clearStale(NextResponse.redirect(url))
    }
  }

  // Redirect authenticated users away from /login
  if (user && pathname.startsWith('/login')) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    url.search = ''
    return NextResponse.redirect(url)
  }

  // IMPORTANT: return the supabaseResponse object as-is so refreshed
  // auth cookies stay in sync between browser and server.
  return clearStale(supabaseResponse)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api routes
     * - /sign/*, /submit/*, /portal/*, /haul/* and /receive/* — public
     *   external pages (token-gated, no login). /haul and /receive are the
     *   transporter and receiver halves of a regulated waste movement.
     *   Excluding them here also skips the proxy for their Server Function
     *   POSTs / file routes, which use the anon-granted RPCs.
     * - the public website pages (home, services, about, our-work, contact,
     *   privacy), as whole path segments. They are static and need no
     *   session, so they skip the proxy and its Supabase call entirely. The
     *   list mirrors PUBLIC_SEGMENTS in src/lib/site-routing.ts (the matcher
     *   must be a literal, so it cannot import it; a test keeps them in step).
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico and common static assets
     */
    // NOTE: .webmanifest MUST stay in the extension list. The manifest is
    // fetched by the browser BEFORE anyone signs in (and by the install
    // prompt), so proxying it returns a 307 to /login and the PWA silently
    // falls back to defaults — wrong name, no standalone display, no icons.
    //
    // NOTE: .well-known/ MUST stay excluded for the same reason — OAuth
    // discovery (RFC 8414 / RFC 9728) is fetched unauthenticated before a
    // connector can start its flow, so proxying it 307s to /login and
    // connector setup fails with a confusing error.
    //
    // NOTE: .xml MUST stay in the extension list for /sitemap.xml, which
    // search engines fetch with no session.
    '/((?!api|sign/|submit/|portal/|haul/|receive/|\\.well-known/|(?:home|services|about|our-work|contact|privacy)(?:/|$)|_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|txt|xml|map|webmanifest)$).*)',
  ],
}
