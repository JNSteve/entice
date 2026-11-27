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

  it('redirects every reserved address except the sign-in page itself', () => {
    for (const s of RESERVED_SEGMENTS) {
      if (s === 'login') continue
      expect(signedOutDestination(`/${s}`), s).toEqual({ kind: 'redirect', path: '/login' })
      expect(signedOutDestination(`/${s}/deeper/path`), s).toEqual({
        kind: 'redirect',
        path: '/login',
      })
    }
  })

  it('lets an unknown address through to the public not-found page', () => {
    // Old links from the previous site, typos: a 404, never the staff sign-in.
    for (const p of ['/asbestos-removal', '/about-us', '/contact-us/thanks', '/icon']) {
      expect(signedOutDestination(p), p).toEqual({ kind: 'continue' })
    }
    // A reserved name is matched as a whole segment, not as a prefix.
    expect(signedOutDestination('/quotes-archive')).toEqual({ kind: 'continue' })
    expect(signedOutDestination('/loginx')).toEqual({ kind: 'continue' })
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
