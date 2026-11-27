import { describe, expect, test } from 'vitest'
import manifest from '../src/app/manifest'

// The PWA must install correctly for BOTH audiences: office/admin land on the
// dashboard, field crew get bounced to /field by requireRole. The root is now
// shared with the public website, so a signed-out install opening '/' would
// land on the public home page. start_url is '/login' instead: signed out it
// is the sign-in form, signed in the proxy forwards it to '/' (the
// role-router), so one install still works for everyone.
describe('PWA manifest', () => {
  const m = manifest()

  test('start_url is the sign-in page, which role-routes once signed in', () => {
    expect(m.start_url).toBe('/login')
  })

  test('installs as a standalone app', () => {
    expect(m.display).toBe('standalone')
    expect(m.scope).toBe('/')
  })

  test('ships the PNG icons iOS and Android need', () => {
    const pngs = (m.icons ?? []).filter((i) => i.type === 'image/png')
    const sizes = pngs.map((i) => `${i.sizes}:${i.purpose ?? 'any'}`)
    expect(sizes).toContain('192x192:any')
    expect(sizes).toContain('512x512:any')
    expect(sizes).toContain('192x192:maskable')
    expect(sizes).toContain('512x512:maskable')
  })
})
