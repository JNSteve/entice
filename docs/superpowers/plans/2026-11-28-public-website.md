# Public Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve a six-page public site for Entice Civil & Remediation from the portal app, with an enquiry form that lands in a new office Enquiries list.

**Architecture:** Public pages live in a `(site)` route group with their own layout and are fully static. The dashboard keeps the route `/`; the proxy rewrites `/` to `/home` for anyone without a valid session. Enquiries are written only through one anon-callable `security definer` function and read only by admin and office.

**Tech Stack:** Next.js 16.2.9 (App Router, `proxy.ts`), React 19, Tailwind 4, Supabase (Postgres + RLS), zod 4, vitest, sharp.

**Spec:** `docs/superpowers/specs/2026-11-28-public-website-design.md`

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before using a Next API (AGENTS.md). Proxy: `01-app/03-api-reference/03-file-conventions/proxy.md`. Metadata files: `.../03-file-conventions/01-metadata/`.
- Worktree: `C:\Users\nickj\Documents\Devman\nexvia\.claude\worktrees\public-website`, branch `feat/public-website`. Never `cd` to the main checkout.
- Public page names: `home`, `services`, `about`, `our-work`, `contact`, `privacy`. They must never collide with a staff address.
- Copy standard: active voice, plain words, none of "robust", "comprehensive", "leverage", no invented facts. No em dashes in public copy.
- A checkable statement (licence, insurance, certification, named person, phone, email, a specific job) is a `Claim` and starts `confirmed: false`. Unconfirmed claims never render in production.
- Brand: navy `#162040` (`bg-primary`), gold `#c9a868`, off-white ground, charcoal text. Gold is an accent: never gold text on white, never white text on gold.
- Any raw `<input>`, `<select>` or `<textarea>` uses `text-base md:text-sm` (iOS focus zoom).
- Next 16 JSX drops the space after `{expr}` on the same line: use template literals or `{' '}`.
- The live database is production. Test rows are `zz`-prefixed and removed afterwards. Migration 0082 is applied only with the owner's go-ahead.
- Tests: `npx vitest run <file>`; full suite `npx vitest run --maxWorkers=1`.
- Dev server from the worktree: terminal with `cwd` = worktree, `$env:NODE_EXTRA_CA_CERTS = 'C:\Users\nickj\norton-ssl-root-ca.pem'; npx next dev -p 3910`. Never run `next build` while it is running.
- Commits end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## File map

| File | Responsibility |
|---|---|
| `src/lib/site-routing.ts` | Public and reserved segment lists; the two proxy decisions |
| `src/proxy.ts` | Wires the decisions; matcher exclusions |
| `src/content/site/claims.ts` | `Claim` type and visibility helpers |
| `src/content/site/company.ts` | `SITE_URL`, name, contact claims, service area |
| `src/content/site/services.ts` | The five services |
| `src/content/site/about.ts` | About copy, directors, credentials, how-we-work points |
| `src/content/site/work.ts` | Our work cards |
| `src/content/site/nav.ts` | Header and footer links |
| `src/components/site/*` | Header, footer, photo slot, section blocks, claim tag, standalone redirect, JSON-LD |
| `src/app/(site)/layout.tsx` | Public shell and metadata |
| `src/app/(site)/{home,services,about,our-work,contact,privacy}/page.tsx` | Pages |
| `src/app/(site)/contact/{enquiry-form.tsx,actions.ts}` | Form and its server action |
| `src/app/robots.ts`, `src/app/sitemap.ts` | Search engine files |
| `src/lib/enquiries.ts` | Statuses, services, labels, transition rules, bot check |
| `supabase/migrations/0082_website_enquiries.sql` | Table, RLS, submit function, audit trigger, sequence |
| `src/app/(office)/enquiries/{page.tsx,enquiries-register.tsx,actions.ts}` | Office list |
| `scripts/site-photos.mjs` | Photo preparation |

---

### Task 1: Routing decisions and proxy

**Files:**
- Create: `src/lib/site-routing.ts`, `tests/site-routing.test.ts`
- Modify: `src/proxy.ts`, `src/app/layout.tsx`, `src/app/manifest.ts`
- Create: `src/app/(site)/layout.tsx`, `src/app/(site)/home/page.tsx` (placeholder shell, replaced in Task 3), `src/components/site/standalone-redirect.tsx`

**Interfaces:**
- Produces: `PUBLIC_SEGMENTS`, `RESERVED_SEGMENTS`, `hasAuthCookie(names: string[]): boolean`, `skipSessionCheck(pathname: string, authCookie: boolean): boolean`, `signedOutDestination(pathname: string): { kind: 'rewrite'; path: '/home' } | { kind: 'redirect'; path: '/login' } | { kind: 'continue' }`

- [ ] **Step 1: Write the failing test** — `tests/site-routing.test.ts`

```ts
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  PUBLIC_SEGMENTS,
  RESERVED_SEGMENTS,
  hasAuthCookie,
  signedOutDestination,
  skipSessionCheck,
} from '@/lib/site-routing'
import { config } from '@/proxy'

const appDir = path.resolve(__dirname, '../src/app')
const dirs = (p: string) =>
  readdirSync(p, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)

describe('segment lists', () => {
  it('public and reserved names never overlap', () => {
    const reserved = new Set<string>(RESERVED_SEGMENTS)
    expect(PUBLIC_SEGMENTS.filter((s) => reserved.has(s))).toEqual([])
  })

  it('every office section is reserved', () => {
    const office = dirs(path.join(appDir, '(office)'))
    expect(office.filter((d) => !RESERVED_SEGMENTS.includes(d as never))).toEqual([])
  })

  it('every top-level app folder is public, reserved or a route group', () => {
    const known = new Set<string>([...PUBLIC_SEGMENTS, ...RESERVED_SEGMENTS])
    const top = dirs(appDir).filter((d) => !d.startsWith('('))
    expect(top.filter((d) => !known.has(d))).toEqual([])
  })

  it('every public segment has a page folder', () => {
    const site = dirs(path.join(appDir, '(site)'))
    expect(PUBLIC_SEGMENTS.filter((s) => !site.includes(s))).toEqual([])
  })
})

describe('proxy decisions', () => {
  it('detects a Supabase auth cookie, chunked or not', () => {
    expect(hasAuthCookie(['theme', 'sb-abc-auth-token'])).toBe(true)
    expect(hasAuthCookie(['sb-abc-auth-token.0', 'sb-abc-auth-token.1'])).toBe(true)
    expect(hasAuthCookie(['theme', 'sb-other'])).toBe(false)
    expect(hasAuthCookie([])).toBe(false)
  })

  it('skips the session check only at the root with no cookie', () => {
    expect(skipSessionCheck('/', false)).toBe(true)
    expect(skipSessionCheck('/', true)).toBe(false)
    expect(skipSessionCheck('/quotes', false)).toBe(false)
  })

  it('sends signed-out visitors to the right place', () => {
    expect(signedOutDestination('/')).toEqual({ kind: 'rewrite', path: '/home' })
    expect(signedOutDestination('/quotes/123')).toEqual({ kind: 'redirect', path: '/login' })
    expect(signedOutDestination('/login')).toEqual({ kind: 'continue' })
  })
})

describe('proxy matcher', () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`)
  const proxied = (p: string) => matcher.test(p)

  it('runs on the root and on staff addresses', () => {
    for (const p of ['/', '/quotes', '/login', '/field/jobs', '/enquiries']) {
      expect(proxied(p), p).toBe(true)
    }
  })

  it('skips every public page, as whole segments only', () => {
    for (const s of PUBLIC_SEGMENTS) {
      expect(proxied(`/${s}`), s).toBe(false)
      expect(proxied(`/${s}/x`), s).toBe(false)
    }
    expect(proxied('/servicesx')).toBe(true)
    expect(proxied('/contacts')).toBe(true)
  })

  it('skips the search engine files and static assets', () => {
    for (const p of ['/sitemap.xml', '/robots.txt', '/manifest.webmanifest', '/site/og.jpg']) {
      expect(proxied(p), p).toBe(false)
    }
  })
})
```

- [ ] **Step 2: Run it** — `npx vitest run tests/site-routing.test.ts`. Expected: FAIL, cannot resolve `@/lib/site-routing`.

- [ ] **Step 3: Implement `src/lib/site-routing.ts`**

```ts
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

/** Where a request with no valid session goes. */
export function signedOutDestination(pathname: string): SignedOutDestination {
  if (pathname === '/') return { kind: 'rewrite', path: '/home' }
  if (pathname.startsWith('/login')) return { kind: 'continue' }
  return { kind: 'redirect', path: '/login' }
}
```

- [ ] **Step 4: Edit `src/proxy.ts`**

Add the import, the early return before `createServerClient`, replace the signed-out redirect, and extend the matcher:

```ts
import {
  hasAuthCookie,
  signedOutDestination,
  skipSessionCheck,
} from '@/lib/site-routing'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // The public website. A visitor or crawler at the root with no session
  // cookie gets the public home straight away, with no call to Supabase.
  if (
    skipSessionCheck(
      pathname,
      hasAuthCookie(request.cookies.getAll().map((c) => c.name))
    )
  ) {
    return NextResponse.rewrite(new URL('/home', request.url))
  }

  let supabaseResponse = NextResponse.next({ request })
  // … unchanged down to clearStale …

  if (!user) {
    const destination = signedOutDestination(pathname)
    if (destination.kind === 'rewrite') {
      // A dead session at the root: show the public home, not the sign-in page.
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
  // … the signed-in /login redirect and the final return are unchanged …
}
```

Matcher (one string; add the public segments and `xml`), with a comment block explaining both:

```ts
'/((?!api|sign/|submit/|portal/|haul/|receive/|\\.well-known/|(?:home|services|about|our-work|contact|privacy)(?:/|$)|_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|txt|xml|map|webmanifest)$).*)',
```

- [ ] **Step 5: Root layout and manifest**

`src/app/layout.tsx` metadata gains (with a comment that the `(site)` layout overrides it):

```ts
  robots: { index: false, follow: false },
```

`src/app/manifest.ts`: `start_url: '/login'`, and rewrite the comment: the root is now the public home for signed-out visitors, `/login` forwards a signed-in user to `/` and on to the dashboard or `/field`.

- [ ] **Step 6: Minimal `(site)` shell so the test's folder check and the rewrite have a target**

`src/components/site/standalone-redirect.tsx`:

```tsx
'use client'

import { useEffect } from 'react'

/**
 * Phones that installed the app before the public site existed still open
 * `/`. Signed out, that is now the public home, so an installed app is sent
 * on to the sign-in page instead.
 */
export function StandaloneRedirect() {
  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    if (standalone) window.location.replace('/login')
  }, [])
  return null
}
```

Create `src/app/(site)/layout.tsx` returning `<>{children}</>` and one `page.tsx` per public segment returning a heading, so every address resolves. Task 3 replaces them.

- [ ] **Step 7: Run** — `npx vitest run tests/site-routing.test.ts`. Expected: PASS (11 tests).

- [ ] **Step 8: Commit** — `feat(site): route the root to a public home for signed-out visitors`

---

### Task 2: Content model and claims

**Files:**
- Create: `src/content/site/claims.ts`, `company.ts`, `services.ts`, `about.ts`, `work.ts`, `nav.ts`, `tests/site-content.test.ts`

**Interfaces:**
- Produces:

```ts
// claims.ts
export type Claim<T = string> = { value: T; confirmed: boolean }
export const SHOW_UNCONFIRMED: boolean          // true outside production
export function claim<T>(value: T, confirmed?: boolean): Claim<T>
export function shown<T>(c: Claim<T>, show?: boolean): T | null
export function visible<T extends { confirmed: boolean }>(items: readonly T[], show?: boolean): T[]

// company.ts
export const SITE_URL = 'https://ecr.com.au'
export const company: {
  name: string; shortName: string; tagline: string; description: string
  serviceArea: string; regions: string[]
  legalName: Claim; abn: Claim
  phone: Claim<{ display: string; tel: string }>; email: Claim
}

// services.ts
export type Photo = { file: string | null; alt: string }
export type Service = {
  slug: 'asbestos' | 'demolition' | 'civil' | 'contaminated-land' | 'hazmat'
  name: string; short: string; intro: string
  includes: string[]; forWho: string; photo: Photo
}
export const services: Service[]

// about.ts
export const about: {
  intro: string[]
  reasons: { title: string; body: string }[]     // the three home-page reasons
  howWeWork: { title: string; body: string }[]
  directors: (Claim<{ name: string; title: string; bio: string }>)[]
  credentials: (Claim<{ label: string; detail: string }>)[]
}

// work.ts
export type WorkCard = {
  slug: string; title: string; kind: string; suburb: string
  summary: string; points: string[]; photo: Photo; confirmed: boolean
}
export const work: WorkCard[]

// nav.ts
export function navLinks(show?: boolean): { href: string; label: string }[]
```

- [ ] **Step 1: Failing test** — `tests/site-content.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { claim, shown, visible } from '@/content/site/claims'
import { company } from '@/content/site/company'
import { services } from '@/content/site/services'
import { about } from '@/content/site/about'
import { work } from '@/content/site/work'
import { navLinks } from '@/content/site/nav'

describe('claims', () => {
  it('start unconfirmed', () => {
    expect(claim('x').confirmed).toBe(false)
  })
  it('an unconfirmed claim is hidden when unconfirmed claims are off', () => {
    expect(shown(claim('x'), false)).toBeNull()
    expect(shown(claim('x'), true)).toBe('x')
    expect(shown(claim('x', true), false)).toBe('x')
  })
  it('visible() filters a list the same way', () => {
    const items = [{ id: 1, confirmed: true }, { id: 2, confirmed: false }]
    expect(visible(items, false).map((i) => i.id)).toEqual([1])
    expect(visible(items, true)).toHaveLength(2)
  })
})

describe('site content', () => {
  const banned = /\b(robust|comprehensive|leverage|world[- ]class|cutting[- ]edge)\b|—/i
  const texts = [
    company.tagline,
    company.description,
    ...services.flatMap((s) => [s.short, s.intro, s.forWho, ...s.includes]),
    ...about.intro,
    ...about.reasons.flatMap((r) => [r.title, r.body]),
    ...about.howWeWork.flatMap((r) => [r.title, r.body]),
    ...work.flatMap((w) => [w.title, w.summary, ...w.points]),
  ]

  it('has the five services with unique slugs', () => {
    expect(services.map((s) => s.slug)).toEqual([
      'asbestos', 'demolition', 'civil', 'contaminated-land', 'hazmat',
    ])
  })
  it('keeps to the drafting standard', () => {
    expect(texts.filter((t) => banned.test(t))).toEqual([])
  })
  it('every photo slot has alt text', () => {
    const photos = [...services.map((s) => s.photo), ...work.map((w) => w.photo)]
    expect(photos.filter((p) => p.alt.trim() === '')).toEqual([])
  })
  it('hides Our work from the menu until a card is confirmed', () => {
    const anyConfirmed = work.some((w) => w.confirmed)
    expect(navLinks(false).some((l) => l.href === '/our-work')).toBe(anyConfirmed)
    expect(navLinks(true).some((l) => l.href === '/our-work')).toBe(work.length > 0)
  })
})
```

- [ ] **Step 2: Run** — expected FAIL (modules missing).

- [ ] **Step 3: `claims.ts`**

```ts
// A claim is a statement someone could check against a licence, a
// certificate, a policy or a person. Every claim starts unconfirmed and stays
// off the live site until the owner confirms it. Outside production an
// unconfirmed claim still renders, tagged, so it can be reviewed.

export type Claim<T = string> = { value: T; confirmed: boolean }

export const SHOW_UNCONFIRMED = process.env.NODE_ENV !== 'production'

export function claim<T>(value: T, confirmed = false): Claim<T> {
  return { value, confirmed }
}

/** The claim's value when it may be shown, else null. */
export function shown<T>(c: Claim<T>, show = SHOW_UNCONFIRMED): T | null {
  return c.confirmed || show ? c.value : null
}

/** Items that may be shown. */
export function visible<T extends { confirmed: boolean }>(
  items: readonly T[],
  show = SHOW_UNCONFIRMED
): T[] {
  return items.filter((i) => i.confirmed || show)
}
```

- [ ] **Step 4: Write the content files.** The copy is authored here, to the drafting standard, from these facts only:

| Fact | Source |
|---|---|
| Entice Civil & Remediation, "ECR" | company profile |
| Head contractor for asbestos removal and remediation, demolition, civil works, contaminated land remediation, hazardous materials | company profile |
| Works across Northern NSW and the Gold Coast, under NSW and Queensland WHS law | company profile |
| Clients: insurers and loss adjusters, builders, venues, schools, government, property managers; often in occupied premises | company profile |
| Three working directors run the jobs | company profile |
| SWMS for high-risk work, a pre-start every shift, daily site records, air monitoring and an independent clearance inspection before an asbestos work area is handed back, waste tracked to a licensed facility | WHS manual as built into the portal |
| Clients get a portal link showing compliance documents and works for each property | portal |
| ABN 75 698 881 560, phone 0434 149 935, email as held in Settings | Settings (claims, unconfirmed) |

Asbestos copy describes the service and its controls. It does not say ECR holds a removal licence; that is a `credentials` claim. Directors are claims (given name and title only). Work cards are drafted from real portal records without client names and are all `confirmed: false`.

`nav.ts`:

```ts
import { SHOW_UNCONFIRMED, visible } from './claims'
import { work } from './work'

export function navLinks(show = SHOW_UNCONFIRMED) {
  return [
    { href: '/services', label: 'Services' },
    { href: '/about', label: 'About' },
    ...(visible(work, show).length > 0
      ? [{ href: '/our-work', label: 'Our work' }]
      : []),
    { href: '/contact', label: 'Contact' },
  ]
}
```

- [ ] **Step 5: Run** — `npx vitest run tests/site-content.test.ts`. Expected: PASS.

- [ ] **Step 6: Commit** — `feat(site): content model, drafted copy and the claim gate`

---

### Task 3: Public shell and pages

**Files:**
- Create: `src/components/site/{site-header.tsx,site-footer.tsx,photo-slot.tsx,blocks.tsx,claim-tag.tsx,json-ld.tsx}`
- Create: `public/site/logo.png` (copy of the branding bucket logo), `public/site/og.jpg`
- Replace: `src/app/(site)/layout.tsx` and the six `page.tsx` files
- Create: `src/app/robots.ts`, `src/app/sitemap.ts`

**Interfaces:**
- Consumes: everything from Task 2; `StandaloneRedirect` from Task 1.
- Produces: `<PhotoSlot photo ratio className priority />`, `<Section>`, `<SectionHeading eyebrow title lead />`, `<CtaBand />`, `<ClaimTag />`, `<ContactButtons />`.

- [ ] **Step 1: `(site)/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import { SITE_URL, company } from '@/content/site/company'
import { SiteHeader } from '@/components/site/site-header'
import { SiteFooter } from '@/components/site/site-footer'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${company.name} | ${company.tagline}`,
    template: `%s | ${company.name}`,
  },
  description: company.description,
  // The root layout marks everything noindex; only the public site is indexed.
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: company.name,
    locale: 'en_AU',
    images: [{ url: '/site/og.jpg', width: 1200, height: 630 }],
  },
  // The portal's PWA identity must not attach to public pages.
  appleWebApp: { capable: false },
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:text-primary"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  )
}
```

- [ ] **Step 2: Components**

- `site-header.tsx` (client, for the phone menu): sticky navy bar; logo (`/site/logo.png`, `next/image`) linking to `/`; `navLinks()` with `usePathname` active state (gold underline); gold "Request a quote" button with navy text linking to `/contact`; below `md` a menu button toggling a full-width panel, closed on route change and on Escape, with `aria-expanded` and `aria-controls`.
- `site-footer.tsx` (server): navy; four columns collapsing to one: company blurb and service area; Services (anchor links); Company (About, Our work when visible, Contact, Privacy); Contact (phone, email, ABN, each through `shown()`); a credentials line listing `visible(about.credentials)`; bottom bar with `© {year} {legal name or company.name}` and a small "Staff login" link to `/login` (`rel="nofollow"`).
- `photo-slot.tsx`: `photo.file` set → `next/image` with `fill`, `sizes`, `object-cover` inside a ratio box; null → navy panel with a faint diagonal line pattern and `role="img"` + `aria-label={photo.alt}`.
- `blocks.tsx`: `Section` (max-w-6xl, responsive padding), `SectionHeading`, `CtaBand` (navy band, heading, quote button, call button when the phone claim is shown), `ContactButtons`.
- `claim-tag.tsx`: amber "Unconfirmed" pill; rendered by callers only when the claim is unconfirmed, which can only happen outside production.
- `json-ld.tsx`: `<script type="application/ld+json">` with a `LocalBusiness` object built from `company`, omitting any field whose claim is not shown.

- [ ] **Step 3: Pages**, each exporting `metadata` with `title`, `description` and `alternates: { canonical: '<path>' }` (`/` for home):

- `home`: `<StandaloneRedirect />`; hero (navy, headline, lead, buttons, hero photo slot); services grid (five cards → `/services#slug`); three reasons; featured work (first three `visible(work)`, section omitted when none); service-area strip; `CtaBand`; `<JsonLd />`.
- `services`: page heading; one `<section id={slug}>` per service alternating photo side, with `scroll-mt` for the sticky header: intro, "What it covers" list, "Who it is for"; `CtaBand`.
- `about`: intro; how we work; directors (`visible(about.directors)`, section omitted when none); credentials (same rule); service area; `CtaBand`.
- `our-work`: `notFound()` when `visible(work)` is empty; else a card grid.
- `contact`: two columns: enquiry form (Task 5; until then a mailto fallback) and a details panel.
- `privacy`: what is collected (the form fields and a scrambled network address used only to limit spam), why, who sees it (ECR office staff), where it is held (Supabase, Sydney), retention (kept while the enquiry is live and with the job record if it becomes work; deleted on request), how to ask for access or deletion.

- [ ] **Step 4: `robots.ts` and `sitemap.ts`**

```ts
// src/app/robots.ts
import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/content/site/company'
import { RESERVED_SEGMENTS } from '@/lib/site-routing'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: RESERVED_SEGMENTS.map((s) => `/${s}`),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
```

```ts
// src/app/sitemap.ts
import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/content/site/company'
import { visible } from '@/content/site/claims'
import { work } from '@/content/site/work'

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '',
    '/services',
    '/about',
    ...(visible(work).length > 0 ? ['/our-work'] : []),
    '/contact',
    '/privacy',
  ]
  return paths.map((p) => ({
    url: `${SITE_URL}${p || '/'}`,
    changeFrequency: 'monthly',
    priority: p === '' ? 1 : 0.7,
  }))
}
```

- [ ] **Step 5: Verify in the browser** on the dev server, signed out: `/`, each page at 375 px and desktop width, no console errors, no horizontal overflow (`documentElement.scrollWidth - clientWidth === 0`), menu opens and closes, `/quotes` → `/login`, `curl -k` of `/sitemap.xml` and `/robots.txt` returns the files. Signed in: `/` is the dashboard, `/home` is the public home.

- [ ] **Step 6: Lint and types** — `npx eslint src/app src/components/site src/content src/lib/site-routing.ts` and `npx tsc --noEmit`. Expected: clean.

- [ ] **Step 7: Commit** — `feat(site): public pages, header, footer, robots and sitemap`

---

### Task 4: Enquiries data layer

**Files:**
- Create: `supabase/migrations/0082_website_enquiries.sql`, `src/lib/enquiries.ts`, `tests/enquiries.test.ts`
- Modify: `src/lib/zod.ts` (append)

**Interfaces:**
- Produces (`enquiries.ts`):

```ts
export const ENQUIRY_STATUSES = ['new', 'contacted', 'quoted', 'closed', 'spam'] as const
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number]
export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string>
export const ENQUIRY_SERVICES = ['asbestos', 'demolition', 'civil', 'contaminated_land', 'hazmat', 'other'] as const
export type EnquiryService = (typeof ENQUIRY_SERVICES)[number]
export const ENQUIRY_SERVICE_LABELS: Record<EnquiryService, string>
export const ENQUIRY_TRANSITIONS: Record<EnquiryStatus, EnquiryStatus[]>
export function canTransitionEnquiry(from: string, to: string): boolean
export function canQuoteEnquiry(status: string, quoteId: string | null): boolean
export const MIN_FILL_MS = 3000
export function looksAutomated(input: { honeypot: string; startedAt: number; now: number }): boolean
export function enquiryQuoteTitle(e: { service: string; location: string | null; name: string }): string
export function enquiryQuoteNotes(e: { number: string; name: string; company: string | null; phone: string | null; email: string | null; location: string | null; message: string }): string
```

- Produces (`zod.ts`): `enquirySubmitSchema`, `enquiryStatusSchema`, `enquiryNoteSchema`, `enquiryQuoteSchema`.
- Produces (SQL): `submit_website_enquiry(p_name text, p_company text, p_phone text, p_email text, p_service text, p_location text, p_message text, p_source_hash text) returns jsonb` → `{ ok: true, number, id }` or `{ error: 'invalid' | 'rate_limited' }`.

- [ ] **Step 1: Failing test** — `tests/enquiries.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import {
  ENQUIRY_STATUSES,
  MIN_FILL_MS,
  canQuoteEnquiry,
  canTransitionEnquiry,
  enquiryQuoteNotes,
  enquiryQuoteTitle,
  looksAutomated,
} from '@/lib/enquiries'
import { enquiryQuoteSchema, enquirySubmitSchema } from '@/lib/zod'

describe('enquiry status rules', () => {
  const allowed: Record<string, string[]> = {
    new: ['contacted', 'closed', 'spam'],
    contacted: ['closed'],
    quoted: ['closed'],
    closed: ['new'],
    spam: ['new'],
  }
  it('allows exactly the listed moves', () => {
    for (const from of ENQUIRY_STATUSES) {
      for (const to of ENQUIRY_STATUSES) {
        expect(canTransitionEnquiry(from, to), `${from}→${to}`).toBe(
          allowed[from].includes(to)
        )
      }
    }
  })
  it('never offers quoted as a manual move', () => {
    expect(ENQUIRY_STATUSES.some((s) => canTransitionEnquiry(s, 'quoted'))).toBe(false)
  })
  it('offers a quote only on open enquiries with none yet', () => {
    expect(canQuoteEnquiry('new', null)).toBe(true)
    expect(canQuoteEnquiry('contacted', null)).toBe(true)
    expect(canQuoteEnquiry('new', 'q1')).toBe(false)
    expect(canQuoteEnquiry('closed', null)).toBe(false)
    expect(canQuoteEnquiry('spam', null)).toBe(false)
  })
})

describe('bot check', () => {
  const now = 1_000_000
  it('flags a filled honeypot', () => {
    expect(looksAutomated({ honeypot: 'x', startedAt: now - 60_000, now })).toBe(true)
  })
  it('flags a submit faster than a person can type', () => {
    expect(looksAutomated({ honeypot: '', startedAt: now - (MIN_FILL_MS - 1), now })).toBe(true)
  })
  it('flags a missing or future start time', () => {
    expect(looksAutomated({ honeypot: '', startedAt: NaN, now })).toBe(true)
    expect(looksAutomated({ honeypot: '', startedAt: now + 5000, now })).toBe(true)
  })
  it('passes a normal submit', () => {
    expect(looksAutomated({ honeypot: '', startedAt: now - 20_000, now })).toBe(false)
  })
})

describe('enquirySubmitSchema', () => {
  const base = { name: 'Zz Test', message: 'Shed roof', service: 'asbestos', phone: '0400 000 000' }
  it('accepts a minimal enquiry and trims it', () => {
    const r = enquirySubmitSchema.safeParse({ ...base, name: '  Zz Test ' })
    expect(r.success && r.data.name).toBe('Zz Test')
  })
  it('needs a phone or an email', () => {
    expect(enquirySubmitSchema.safeParse({ ...base, phone: '' }).success).toBe(false)
    expect(
      enquirySubmitSchema.safeParse({ ...base, phone: '', email: 'a@b.co' }).success
    ).toBe(true)
  })
  it('rejects a bad email, an unknown service and an over-long message', () => {
    expect(enquirySubmitSchema.safeParse({ ...base, email: 'nope' }).success).toBe(false)
    expect(enquirySubmitSchema.safeParse({ ...base, service: 'roofing' }).success).toBe(false)
    expect(
      enquirySubmitSchema.safeParse({ ...base, message: 'x'.repeat(4001) }).success
    ).toBe(false)
  })
  it('turns blank optional fields into null', () => {
    const r = enquirySubmitSchema.safeParse({ ...base, company: ' ', location: '' })
    expect(r.success && [r.data.company, r.data.location]).toEqual([null, null])
  })
})

describe('enquiryQuoteSchema', () => {
  it('needs a client id for an existing client', () => {
    expect(enquiryQuoteSchema.safeParse({ mode: 'existing', title: 'T' }).success).toBe(false)
  })
  it('needs a name for a new client', () => {
    expect(
      enquiryQuoteSchema.safeParse({ mode: 'new', title: 'T', client_name: ' ', client_type: 'commercial' }).success
    ).toBe(false)
  })
})

describe('quote prefill', () => {
  it('titles the quote from the service and place', () => {
    expect(enquiryQuoteTitle({ service: 'asbestos', location: 'Tweed Heads', name: 'Zz' })).toBe(
      'Asbestos removal and remediation, Tweed Heads'
    )
    expect(enquiryQuoteTitle({ service: 'other', location: null, name: 'Zz Test' })).toBe(
      'Website enquiry, Zz Test'
    )
  })
  it('carries the enquiry into the notes', () => {
    const notes = enquiryQuoteNotes({
      number: 'ENQ-0001', name: 'Zz Test', company: null, phone: '0400', email: null,
      location: 'Tweed Heads', message: 'Shed roof',
    })
    expect(notes).toContain('ENQ-0001')
    expect(notes).toContain('Zz Test')
    expect(notes).toContain('0400')
    expect(notes).toContain('Shed roof')
    expect(notes).not.toContain('null')
  })
})
```

(`client_type` in the test uses a real member of `CLIENT_TYPES`; check `src/lib/zod.ts:12` and substitute if `commercial` is not one.)

- [ ] **Step 2: Run** — expected FAIL.

- [ ] **Step 3: `src/lib/enquiries.ts`** — implement exactly the interface above. `ENQUIRY_TRANSITIONS = { new: ['contacted','closed','spam'], contacted: ['closed'], quoted: ['closed'], closed: ['new'], spam: ['new'] }`. Service labels match the public service names; `other` → "Something else". `looksAutomated` returns true when `honeypot.trim() !== ''`, when `startedAt` is not finite, when `startedAt > now`, or when `now - startedAt < MIN_FILL_MS`. `enquiryQuoteTitle` → `` `${label}, ${location ?? name}` `` with `other` labelled "Website enquiry". `enquiryQuoteNotes` → a first line `From website enquiry ENQ-0001`, then `Name:`, `Company:`, `Phone:`, `Email:`, `Site:` lines for the values present, a blank line, then the message. No imports from `node:*` (the office register imports this file client-side).

- [ ] **Step 4: Append to `src/lib/zod.ts`**

```ts
// ─── Website enquiries (public contact form + office register) ──────────────

const enquiryText = (max: number) =>
  z
    .string()
    .max(max, `Keep this under ${max} characters`)
    .nullish()
    .transform((v) => (v == null || v.trim() === '' ? null : v.trim()))

export const enquirySubmitSchema = z
  .object({
    name: z.string().trim().min(1, 'Your name is required').max(120),
    company: enquiryText(160),
    phone: enquiryText(40),
    email: enquiryText(200).refine(
      (v) => v === null || z.email().safeParse(v).success,
      'That email address does not look right'
    ),
    service: z.enum(ENQUIRY_SERVICES).default('other'),
    location: enquiryText(160),
    message: z
      .string()
      .trim()
      .min(1, 'Tell us a little about the job')
      .max(4000, 'Keep the message under 4000 characters'),
  })
  .refine((v) => v.phone !== null || v.email !== null, {
    message: 'Give us a phone number or an email so we can reply',
    path: ['phone'],
  })

export type EnquirySubmitInput = z.infer<typeof enquirySubmitSchema>

export const enquiryStatusSchema = z.object({ status: z.enum(ENQUIRY_STATUSES) })

export const enquiryNoteSchema = z.object({
  office_note: z
    .string()
    .max(2000, 'Keep the note under 2000 characters')
    .transform((v) => (v.trim() === '' ? null : v.trim())),
})

export const enquiryQuoteSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('existing'),
    title: z.string().trim().min(1, 'Title is required'),
    client_id: z.uuid('Pick a client'),
  }),
  z.object({
    mode: z.literal('new'),
    title: z.string().trim().min(1, 'Title is required'),
    client_name: z.string().trim().min(1, 'Client name is required'),
    client_type: z.enum(CLIENT_TYPES),
  }),
])
```

with `import { ENQUIRY_SERVICES, ENQUIRY_STATUSES } from '@/lib/enquiries'` at the top.

- [ ] **Step 5: Run** — `npx vitest run tests/enquiries.test.ts`. Expected: PASS.

- [ ] **Step 6: Migration `supabase/migrations/0082_website_enquiries.sql`**

```sql
-- 0082: enquiries from the public website (ecr.com.au contact form).
--
-- The public can WRITE one row through submit_website_enquiry() and can read
-- nothing. Admin and office read and manage the list at /enquiries.
--
-- The anon key is public, so the function is callable from anywhere, not only
-- from the site's server action. It therefore re-validates everything and
-- carries its own caps:
--   * 5 per sender (p_source_hash, a salted hash of the network address) per
--     hour. A direct caller can vary the hash, so this only stops ordinary
--     repeat submissions through the form.
--   * 30 in any 24 hours across all senders. This is the real flood limit.
--     When it trips the form tells visitors to phone instead.
--
-- Spec: docs/superpowers/specs/2026-11-28-public-website-design.md
-- 0080 and 0081 belong to branches that are built but not yet merged.

create table website_enquiries (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,           -- ENQ-0001 via next_number('enquiry')
  name text not null check (char_length(name) between 1 and 120),
  company text check (company is null or char_length(company) <= 160),
  phone text check (phone is null or char_length(phone) <= 40),
  email text check (email is null or char_length(email) <= 200),
  service text not null default 'other'
    check (service in ('asbestos','demolition','civil','contaminated_land','hazmat','other')),
  location text check (location is null or char_length(location) <= 160),
  message text not null check (char_length(message) between 1 and 4000),
  status text not null default 'new'
    check (status in ('new','contacted','quoted','closed','spam')),
  office_note text check (office_note is null or char_length(office_note) <= 2000),
  quote_id uuid references quotes(id) on delete set null,
  handled_by uuid references profiles(id),
  -- Rate limiting only. Never shown in the office UI.
  source_hash text check (source_hash is null or char_length(source_hash) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_enquiries_reachable check (phone is not null or email is not null)
);
create index website_enquiries_created_idx on website_enquiries (created_at desc);
create index website_enquiries_status_idx on website_enquiries (status);
create index website_enquiries_source_idx on website_enquiries (source_hash, created_at desc);

alter table website_enquiries enable row level security;

-- Admin and office manage. Supervisors and field: nothing. No INSERT policy
-- for anyone: the only way in is submit_website_enquiry().
create policy website_enquiries_select_admin_office on website_enquiries
  for select to authenticated
  using (current_app_role() in ('admin','office'));
create policy website_enquiries_update_admin_office on website_enquiries
  for update to authenticated
  using (current_app_role() in ('admin','office'))
  with check (current_app_role() in ('admin','office'));
create policy website_enquiries_delete_admin on website_enquiries
  for delete to authenticated
  using (current_app_role() = 'admin');

create trigger website_enquiries_audit
  after insert or update or delete on website_enquiries
  for each row execute function audit_whs();

insert into sequences (key, next_value) values ('enquiry', 1)
on conflict (key) do nothing;

create function submit_website_enquiry(
  p_name text,
  p_company text,
  p_phone text,
  p_email text,
  p_service text,
  p_location text,
  p_message text,
  p_source_hash text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_company text := nullif(trim(coalesce(p_company, '')), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_email text := nullif(trim(coalesce(p_email, '')), '');
  v_service text := coalesce(nullif(trim(coalesce(p_service, '')), ''), 'other');
  v_location text := nullif(trim(coalesce(p_location, '')), '');
  v_message text := trim(coalesce(p_message, ''));
  v_hash text := nullif(left(trim(coalesce(p_source_hash, '')), 64), '');
  v_number text;
  v_id uuid;
begin
  if v_name = '' or char_length(v_name) > 120
     or v_message = '' or char_length(v_message) > 4000
     or char_length(coalesce(v_company, '')) > 160
     or char_length(coalesce(v_phone, '')) > 40
     or char_length(coalesce(v_email, '')) > 200
     or char_length(coalesce(v_location, '')) > 160
     or (v_phone is null and v_email is null)
     or (v_email is not null and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
     or v_service not in ('asbestos','demolition','civil','contaminated_land','hazmat','other')
  then
    return jsonb_build_object('error', 'invalid');
  end if;

  if v_hash is not null and (
       select count(*) from website_enquiries
        where source_hash = v_hash
          and created_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  if (select count(*) from website_enquiries
       where created_at > now() - interval '24 hours') >= 30 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  v_number := 'ENQ-' || lpad(next_number('enquiry')::text, 4, '0');

  insert into website_enquiries
    (number, name, company, phone, email, service, location, message, source_hash)
  values
    (v_number, v_name, v_company, v_phone, v_email, v_service, v_location,
     v_message, v_hash)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'number', v_number, 'id', v_id);
end $$;

revoke execute on function
  submit_website_enquiry(text, text, text, text, text, text, text, text) from public;
grant execute on function
  submit_website_enquiry(text, text, text, text, text, text, text, text)
  to anon, authenticated;
```

- [ ] **Step 7: Commit** — `feat(enquiries): table, guarded submit function, status rules and schemas`

---

### Task 5: Contact form

**Files:**
- Create: `src/app/(site)/contact/actions.ts`, `src/app/(site)/contact/enquiry-form.tsx`
- Modify: `src/app/(site)/contact/page.tsx`, `src/lib/notify.ts`

**Interfaces:**
- Consumes: `enquirySubmitSchema`, `looksAutomated`, `ENQUIRY_SERVICES`, `ENQUIRY_SERVICE_LABELS`, `submit_website_enquiry`.
- Produces: `submitEnquiry(prev: EnquiryFormState, formData: FormData): Promise<EnquiryFormState>` where

```ts
export type EnquiryFormState =
  | { status: 'idle' }
  | { status: 'sent'; number: string | null }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string>; values: Record<string, string> }
```

and `notifyOfficeNewEnquiry(input: { id: string; number: string; name: string; company: string | null; service: string; location: string | null; message: string }): Promise<void>`.

- [ ] **Step 1: `actions.ts`**

```ts
'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
import { looksAutomated } from '@/lib/enquiries'
import { notifyOfficeNewEnquiry } from '@/lib/notify'
import { enquirySubmitSchema } from '@/lib/zod'

export type EnquiryFormState =
  | { status: 'idle' }
  | { status: 'sent'; number: string | null }
  | {
      status: 'error'
      message: string
      fieldErrors?: Record<string, string>
      values: Record<string, string>
    }

const FIELDS = ['name', 'company', 'phone', 'email', 'service', 'location', 'message'] as const

const UNAVAILABLE =
  'The form is not available right now. Please call or email us instead.'

/** Salted hash of the sender's address. Used only to limit repeat submits. */
async function sourceHash(): Promise<string | null> {
  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip')
  if (!ip) return null
  const salt = process.env.ENQUIRY_SALT ?? 'ecr-website-enquiry'
  return createHash('sha256').update(`${salt}|${ip}`).digest('hex').slice(0, 48)
}

export async function submitEnquiry(
  _prev: EnquiryFormState,
  formData: FormData
): Promise<EnquiryFormState> {
  const values = Object.fromEntries(
    FIELDS.map((f) => [f, String(formData.get(f) ?? '')])
  ) as Record<(typeof FIELDS)[number], string>

  // Automated submits get the same confirmation a person would, and nothing
  // is saved. Telling a bot it was caught only teaches it.
  if (
    looksAutomated({
      honeypot: String(formData.get('website') ?? ''),
      startedAt: Number(formData.get('started')),
      now: Date.now(),
    })
  ) {
    return { status: 'sent', number: null }
  }

  const parsed = enquirySubmitSchema.safeParse(values)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'message')
      fieldErrors[key] ??= issue.message
    }
    return {
      status: 'error',
      message: 'Please check the highlighted fields.',
      fieldErrors,
      values,
    }
  }

  const supabase = createPublicClient()
  const { data, error } = await supabase.rpc('submit_website_enquiry', {
    p_name: parsed.data.name,
    p_company: parsed.data.company,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email,
    p_service: parsed.data.service,
    p_location: parsed.data.location,
    p_message: parsed.data.message,
    p_source_hash: await sourceHash(),
  })

  const result = data as { ok?: boolean; number?: string; id?: string; error?: string } | null
  if (error || !result?.ok || !result.number || !result.id) {
    if (error) console.error('[enquiry] submit failed:', error.message)
    return { status: 'error', message: UNAVAILABLE, values }
  }

  const { number, id } = result
  after(() =>
    notifyOfficeNewEnquiry({
      id,
      number,
      name: parsed.data.name,
      company: parsed.data.company,
      service: parsed.data.service,
      location: parsed.data.location,
      message: parsed.data.message,
    })
  )

  return { status: 'sent', number }
}
```

- [ ] **Step 2: `enquiry-form.tsx`** (client): `useActionState(submitEnquiry, { status: 'idle' })`; inputs from `@/components/ui/{input,textarea,label,button}`; a native `<select>` for service with `text-base md:text-sm`; `defaultValue` from `state.values` on error so nothing typed is lost; per-field error text with `aria-invalid` and `aria-describedby`; a top `role="alert"` message; the honeypot `<input name="website" tabIndex={-1} autoComplete="off">` inside an `aria-hidden` wrapper positioned off-screen; `<input type="hidden" name="started">` whose value is set from `Date.now()` in a `useEffect` on mount; submit button disabled while pending. On `sent`: replace the form with a confirmation panel (`role="status"`) showing the number when there is one and the phone number when its claim is shown. A line under the button links to `/privacy`. An optional `service` prop preselects from `?service=` (read in the page from `searchParams` only if that keeps the page static; otherwise read `window.location.search` in the form's mount effect).

- [ ] **Step 3: `notifyOfficeNewEnquiry` in `src/lib/notify.ts`** — reads `settings.email` and `settings.company_name` through `createAdminClient()` (`src/lib/supabase/server.ts`); if the service key is absent (local development) log one console line and return. Then:

```ts
await sendEmail({
  to: settings.email,
  subject: `${input.number} · new website enquiry from ${input.name}`,
  template: 'office_new_enquiry',
  entityKind: 'website_enquiry',
  entityId: input.id,
  html: renderEmail({
    companyName: settings.company_name,
    heading: 'New website enquiry',
    rows: [
      { label: 'Enquiry', value: input.number },
      { label: 'From', value: input.company ? `${input.name}, ${input.company}` : input.name },
      { label: 'Service', value: ENQUIRY_SERVICE_LABELS[input.service as EnquiryService] ?? input.service },
      { label: 'Site', value: input.location ?? 'Not given' },
    ],
    quote: preview(input.message),
    cta: base ? { label: 'Open enquiries', url: `${base}/enquiries` } : null,
  }),
})
```

wrapped in the file's usual `try { … } catch (err) { console.error('[notify] office new-enquiry alert failed:', err) }`.

- [ ] **Step 4: Wire the form into `contact/page.tsx`.**

- [ ] **Step 5: Browser check without the migration:** submit a valid form on localhost. Expected: the "not available, please call" message and the typed values still in the fields (the function does not exist yet). Fill the honeypot via the console and submit: expected the confirmation panel with no number. Field errors show for an empty name and for neither phone nor email.

- [ ] **Step 6: Commit** — `feat(site): enquiry form with spam checks and office alert`

---

### Task 6: Office Enquiries

**Files:**
- Create: `src/app/(office)/enquiries/page.tsx`, `enquiries-register.tsx`, `actions.ts`
- Modify: `src/app/(office)/office-shell.tsx`, `src/app/(office)/dashboard-cards.tsx`, `src/app/(office)/page.tsx`, `src/components/StatusBadge.tsx` (labels for `new`, `contacted`, `closed`, `spam` if absent)

**Archetype to follow:** `src/app/(office)/clients/requests/{page.tsx,requests-register.tsx,actions.ts}` — same table, filter chips, drawer and toast patterns.

**Interfaces:**
- Consumes: Task 4 helpers and schemas; `createQuote` from `src/app/(office)/quotes/actions.ts`; `createClient` and `upsertContact` behaviour from `src/app/(office)/clients/actions.ts`.
- Produces:

```ts
export async function setEnquiryStatus(id: string, data: unknown): Promise<{ error?: string }>
export async function setEnquiryNote(id: string, data: unknown): Promise<{ error?: string }>
export async function createQuoteFromEnquiry(id: string, data: unknown): Promise<{ error?: string; quoteId?: string }>
```

- [ ] **Step 1: `actions.ts`** — each action starts with `requireRole('admin', 'office')`.
  - `setEnquiryStatus`: parse `enquiryStatusSchema`; load `id, status`; refuse unless `canTransitionEnquiry`; update `status`, `handled_by`, `updated_at`; `revalidatePath('/enquiries')` and `revalidatePath('/')`.
  - `setEnquiryNote`: parse `enquiryNoteSchema`; update `office_note`, `updated_at`.
  - `createQuoteFromEnquiry`: parse `enquiryQuoteSchema`; load the enquiry; refuse unless `canQuoteEnquiry`. For `mode: 'new'`: insert the client (`name`, `type`) and a contact (`client_id`, `name`, `email`, `phone` from the enquiry), returning the contact id. For `existing`: confirm the client exists and is not archived. Call `createQuote({ client_id, contact_id, title })`; on error return it. Update the quote's `notes` with `enquiryQuoteNotes(enquiry)`. Update the enquiry with `quote_id`, `status: 'quoted'`, `handled_by`, `updated_at`, filtered by `.eq('id', id).is('quote_id', null)`. Revalidate `/enquiries`, `/`, `/quotes`, `/clients`. Return `{ quoteId }`.
- [ ] **Step 2: `page.tsx`** — `requireRole('admin', 'office')`; select all columns except `source_hash`, with `quotes(number)`, newest first; also load non-archived clients (`id, name`) for the dialog and pass `CLIENT_TYPES`.
- [ ] **Step 3: `enquiries-register.tsx`** — filter chips (All open = not spam, then each status with counts; Spam hidden unless chosen); table (number, received, name and company, service, location, status); row click opens the drawer: message (`whitespace-pre-wrap`), `tel:` and `mailto:` links, note textarea with Save, the transition buttons from `ENQUIRY_TRANSITIONS` (labels: Contacted, Close, Spam, Reopen), and "Create quote" when `canQuoteEnquiry`, else a link to the quote. The create-quote dialog: a title input prefilled from `enquiryQuoteTitle`, a two-way toggle (Existing client / New client), a searchable client `<select>` or name + type inputs prefilled from the enquiry; on success `router.push(`/quotes/${quoteId}`)`.
- [ ] **Step 4: Menu and dashboard** — `office-shell.tsx`: `{ label: 'Enquiries', href: '/enquiries', icon: MailIcon, roles: ['admin', 'office'] }` after Requests. `dashboard-cards.tsx`: `WebsiteEnquiriesCard({ data }: { data: WebsiteEnquiryRow[] | null })` using `DashboardCard title="Website enquiries" href="/enquiries"`, a `CARD_CHIP` entry, rows of number, name, service and received date, `MoreNote`. `page.tsx`: `loadWebsiteEnquiries(supabase)` selecting `status = 'new'` newest first, added to the `Promise.all` behind `showMoney`, rendered after `PortalActivityCard`.
- [ ] **Step 5: Lint and types** — `npx eslint src/app src/lib src/components` and `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 6: Commit** — `feat(enquiries): office list, quote from an enquiry, dashboard card`

---

### Task 7: Photo preparation

**Files:**
- Create: `scripts/site-photos.mjs`
- Modify: `.gitignore` (add `site-photos/inbox/`)

- [ ] **Step 1: Script**

```js
// Prepares owner-supplied photos for the public website.
//   node scripts/site-photos.mjs
// Reads site-photos/inbox/*, writes public/site/photos/<name>.jpg at most
// 2000 px wide with ALL metadata removed. Phone photos carry GPS coordinates;
// a job photo published with them would give away a client's address.
import { mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const inbox = path.resolve('site-photos/inbox')
const out = path.resolve('public/site/photos')
const slug = (name) =>
  path.parse(name).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

await mkdir(out, { recursive: true })
let files = []
try {
  files = (await readdir(inbox)).filter((f) => /\.(jpe?g|png|webp|tiff?)$/i.test(f))
} catch {
  console.error(`No inbox folder at ${inbox}`)
  process.exit(1)
}

for (const file of files) {
  const target = path.join(out, `${slug(file)}.jpg`)
  // rotate() with no argument applies the EXIF orientation before the
  // metadata is dropped, so portrait photos stay upright. sharp writes no
  // metadata unless asked to.
  const info = await sharp(path.join(inbox, file))
    .rotate()
    .resize({ width: 2000, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(target)
  const meta = await sharp(target).metadata()
  if (meta.exif || meta.xmp || meta.iptc) {
    throw new Error(`${target} still carries metadata`)
  }
  console.log(`${file} → ${path.relative('.', target)} (${info.width}×${info.height})`)
}
console.log(`${files.length} photo(s) prepared.`)
```

- [ ] **Step 2: Prove the strip.** In the scratchpad, generate a JPEG with GPS EXIF using `sharp(...).withExif({ IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '28/1 10/1 0/1' } })`, copy it to `site-photos/inbox/zz-gps.jpg`, run the script, confirm the source reports `exif` and the output does not, then delete both files.
- [ ] **Step 3: Commit** — `chore(site): photo preparation script that strips metadata`

---

### Task 8: Proof

- [ ] Full suite: `npx vitest run --maxWorkers=1`. Expected: all pass.
- [ ] `npx tsc --noEmit` and `npx eslint` clean.
- [ ] Dev server stopped, then `npx next build`. Confirm `/home`, `/services`, `/about`, `/contact`, `/privacy` are listed static. Grep the built `home` and `about` HTML under `.next/server/app/` for one unconfirmed claim's text (the ABN): expected absent.
- [ ] Signed-out and signed-in browser checks from the spec's Proof section.
- [ ] With the owner's go-ahead: apply 0082; run the `zz` enquiry round trip (submit, list, dashboard card, quote against a `zz` client, honeypot saves nothing, sixth submit in the hour refused); delete the `zz` rows and roll back the `enquiry` and work-number sequences.
- [ ] Hand the owner the confirm list and the localhost address.
