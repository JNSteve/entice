import { beforeEach, describe, expect, test, vi } from 'vitest'

/** Choosing which sites a client link shows: rule, office actions, emails. */
const m = vi.hoisted(() => ({
  rows: {} as Record<string, unknown>,
  writes: [] as { table: string; op: string; values: unknown }[],
  sendEmail: vi.fn(),
}))

function table(name: string) {
  const result = { data: m.rows[name] ?? null, error: null }
  const builder: Record<string, unknown> = {
    then: (ok: (r: typeof result) => unknown) => Promise.resolve(result).then(ok),
  }
  for (const k of ['select', 'eq', 'is', 'in', 'not', 'gte', 'lte', 'lt', 'order', 'limit', 'single', 'maybeSingle']) {
    builder[k] = () => builder
  }
  for (const op of ['insert', 'update']) {
    builder[op] = (values: unknown) => {
      m.writes.push({ table: name, op, values })
      return builder
    }
  }
  return builder
}

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/auth', () => ({ requireRole: async () => ({ id: 'staff-1' }) }))
vi.mock('@/lib/supabase/public', () => ({ createPublicClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ from: table }),
  createAdminClient: () => ({ from: table }),
}))
vi.mock('@/lib/email', async (original) => ({
  ...(await original<typeof import('@/lib/email')>()),
  sendEmail: m.sendEmail,
}))

import type { SupabaseClient } from '@supabase/supabase-js'
import { createClientLink, setClientLinkSites } from '@/lib/client-links'
import { notifyClientQuoteSent, pickLiveLink, runDailyDigests } from '@/lib/notify'
import { linkCoversSite } from '@/lib/portal'
import { todayAU } from '@/lib/tz'

const CLIENT = '11111111-1111-4111-8111-111111111111'
const A = '22222222-2222-4222-8222-222222222222'
const B = '33333333-3333-4333-8333-333333333333'
const live = { revoked_at: null, expires_at: null }

beforeEach(() => {
  m.rows = {}
  m.writes = []
  m.sendEmail.mockReset().mockResolvedValue({ status: 'sent' })
})

describe('linkCoversSite', () => {
  test('an all-sites link covers any site and work with no site', () => {
    expect(linkCoversSite({ site_ids: null }, A)).toBe(true)
    expect(linkCoversSite({ site_ids: null }, null)).toBe(true)
  })

  test('a restricted link covers only its sites, never work with no site', () => {
    expect(linkCoversSite({ site_ids: [A] }, A)).toBe(true)
    expect(linkCoversSite({ site_ids: [A] }, B)).toBe(false)
    expect(linkCoversSite({ site_ids: [A] }, null)).toBe(false)
  })

  test('a register link covers its own site', () => {
    const link = { scope: 'register', site_id: A, site_ids: null }
    expect(linkCoversSite(link, A)).toBe(true)
    expect(linkCoversSite(link, B)).toBe(false)
  })
})

describe('issuing and editing', () => {
  test('the chosen sites are saved on the new link', async () => {
    m.rows.sites = [{ id: A }]
    m.rows.client_links = { id: 'link-1' }

    await createClientLink({ client_id: CLIENT, label: 'Test', site_ids: [A] })

    expect(m.writes).toEqual([
      { table: 'client_links', op: 'insert', values: expect.objectContaining({ site_ids: [A] }) },
    ])
  })

  test('leaving the choice out is refused, not treated as all sites', async () => {
    expect(await createClientLink({ client_id: CLIENT, label: 'Test' })).toHaveProperty('error')
    expect(await createClientLink({ client_id: CLIENT, label: 'Test', site_ids: [] })).toHaveProperty(
      'error'
    )
    expect(m.writes).toEqual([])
  })

  test("another client's site is refused", async () => {
    m.rows.sites = [{ id: A }]

    expect(
      await createClientLink({ client_id: CLIENT, label: 'Test', site_ids: [A, B] })
    ).toHaveProperty('error')
    expect(await setClientLinkSites(CLIENT, CLIENT, [A, B])).toHaveProperty('error')
    expect(m.writes).toEqual([])
  })

  test('a link can be opened back up to all sites', async () => {
    m.rows.client_links = { id: CLIENT }

    expect(await setClientLinkSites(CLIENT, CLIENT, null)).toEqual({})
    expect(m.writes).toEqual([{ table: 'client_links', op: 'update', values: { site_ids: null } }])
  })
})

describe('emails', () => {
  test('a link that cannot show the site is never picked, even when preferred', () => {
    const forB = { id: 'b', token: 'tb', ...live, site_ids: [B] }
    const forA = { id: 'a', token: 'ta', ...live, site_ids: [A] }
    expect(pickLiveLink([forB, forA], A, 'b')?.id).toBe('a')
    expect(pickLiveLink([forB], A)).toBeNull()
  })

  test('a register poster link is never emailed', () => {
    const poster = { id: 'r', token: 'tr', ...live, scope: 'register', site_id: A, site_ids: null }
    expect(pickLiveLink([poster], A)).toBeNull()
  })

  test('a quote email uses the link that shows its site', async () => {
    m.rows.quotes = { id: 'q1', number: 'Q-1', title: 'Works', client_id: CLIENT, site_id: A }
    m.rows.contacts = [{ name: 'Pat', email: 'pat@example.com' }]
    m.rows.client_links = [
      { id: 'b', token: 'token-b', ...live, site_ids: [B] },
      { id: 'a', token: 'token-a', ...live, site_ids: [A] },
    ]

    await notifyClientQuoteSent({ quoteId: 'q1' })

    const { html } = m.sendEmail.mock.calls[0][0]
    expect(html).toContain('/portal/token-a/')
    expect(html).not.toContain('token-b')
  })

  test('the compliance digest leaves out sites no digest link covers', async () => {
    const due = (id: string, name: string) => ({
      title: `Register ${name}`,
      kind: 'asbestos_register',
      review_due: todayAU(),
      sites: { id, name, client_id: CLIENT },
    })
    m.rows.settings = { company_name: 'ECR', email: null }
    m.rows.property_compliance_items = [due(A, 'Alpha'), due(B, 'Bravo')]
    m.rows.clients = [{ id: CLIENT, name: 'Client', archived: false }]
    m.rows.contacts = [{ client_id: CLIENT, name: 'Pat', email: 'pat@example.com' }]
    m.rows.client_links = [
      { id: 'a', client_id: CLIENT, token: 'token-a', ...live, notifications_enabled: true, site_ids: [A] },
      { id: 'b', client_id: CLIENT, token: 'token-b', ...live, notifications_enabled: false, site_ids: [B] },
    ]

    await runDailyDigests({ from: table } as unknown as SupabaseClient)

    const mail = m.sendEmail.mock.calls.find(([e]) => e.template === 'client_compliance_digest')![0]
    expect(mail.html).toContain('Alpha')
    expect(mail.html).not.toContain('Bravo')
    expect(mail.html).toContain('token-a')
  })
})
