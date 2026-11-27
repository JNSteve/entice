// Which addresses belong to the public website and which to the portal, and
// what the proxy does with a visitor at each. Pure, so the rules have tests
// (tests/site-routing.test.ts) and src/proxy.ts only wires them up.

/** First path segment of every public page. `/` is served from `home`. */
export const PUBLIC_SEGMENTS = [
  'home',
  'services',
  'about',
  'our-work',
  'contact',
  'privacy',
] as const

/**
 * First path segments owned by the staff, crew and token sides. A public page
 * may never take one of these names; the test fails if a new office section
 * is added without being listed here.
 */
export const RESERVED_SEGMENTS = [
  '.well-known',
  'api',
  'login',
  'field',
  'portal',
  'sign',
  'submit',
  'haul',
  'receive',
  'clients',
  'documents',
  'enquiries',
  'invoices',
  'jobs',
  'money',
  'projects',
  'quotes',
  'reports',
  'schedule',
  'settings',
  'signoffs',
  'site-days',
  'vendors',
  'whs',
] as const

const AUTH_COOKIE = /^sb-.+-auth-token/

/** True when the request carries a Supabase session cookie (chunked or not). */
export function hasAuthCookie(cookieNames: string[]): boolean {
  return cookieNames.some((name) => AUTH_COOKIE.test(name))
}

/**
 * True when the proxy can answer without asking Supabase who this is: an
 * ordinary visitor or crawler at the root, with no session cookie at all.
 */
export function skipSessionCheck(pathname: string, authCookie: boolean): boolean {
  return pathname === '/' && !authCookie
}

export type SignedOutDestination =
  | { kind: 'rewrite'; path: '/home' }
  | { kind: 'redirect'; path: '/login' }
  | { kind: 'continue' }

/**
 * Where a request with no valid session goes.
 *
 * - The root shows the public home.
 * - A staff, crew or token address goes to the sign-in page.
 * - Anything else is an address that does not exist (an old link from the
 *   previous ecr.com.au site, a typo). It continues, so Next answers with the
 *   public "page not found" (src/app/not-found.tsx) and a real 404, instead
 *   of dropping a member of the public on the staff sign-in form. This is
 *   safe because every routable top-level folder is either public or
 *   reserved (the test enforces it), so nothing private lives outside the
 *   reserved names, and every staff page checks the session itself anyway.
 */
export function signedOutDestination(pathname: string): SignedOutDestination {
  if (pathname === '/') return { kind: 'rewrite', path: '/home' }
  const first = pathname.split('/')[1] ?? ''
  if (first === 'login') return { kind: 'continue' }
  if ((RESERVED_SEGMENTS as readonly string[]).includes(first)) {
    return { kind: 'redirect', path: '/login' }
  }
  return { kind: 'continue' }
}
