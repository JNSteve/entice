import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/**
 * Links handed to clients always open on the ECR domain, whichever address
 * the office happens to be signed in on and whatever NEXT_PUBLIC_APP_URL says
 * (that variable stays on the vercel.app address for the Xero callback).
 */
const m = vi.hoisted(() => ({
  rows: {} as Record<string, unknown>,
  sendEmail: vi.fn(),
}))

/** Every filter returns the builder; awaiting it yields the table's rows. */
function table(name: string) {
  const result = { data: m.rows[name] ?? null, error: null }
  const builder: Record<string, unknown> = {
    then: (ok: (r: typeof result) => unknown) => Promise.resolve(result).then(ok),
  }
  for (const k of ['select', 'insert', 'eq', 'is', 'order', 'limit', 'single', 'maybeSingle']) {
    builder[k] = () => builder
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

import { createClientLink, sendClientLinkInvite } from '@/lib/client-links'
import { clientPortalUrl } from '@/lib/client-portal-url'
import { notifyClientQuoteSent } from '@/lib/notify'

const ID = '11111111-1111-4111-8111-111111111111'
const VERCEL = 'https://entice-pink.vercel.app'

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', VERCEL)
  m.sendEmail.mockReset().mockResolvedValue({ status: 'sent' })
  m.rows = {}
})
afterEach(() => vi.unstubAllEnvs())

test('a portal address is the ECR domain plus the token', () => {
  expect(clientPortalUrl('tok')).toBe('https://www.ecr.com.au/portal/tok')
})

test('a deep link keeps its path inside the portal', () => {
  expect(clientPortalUrl('tok', '/sites/s1?tab=billing')).toBe(
    'https://www.ecr.com.au/portal/tok/sites/s1?tab=billing'
  )
})

test('issuing a link from the vercel address returns an ECR link', async () => {
  m.rows.client_links = { id: 'link-1' }

  const result = await createClientLink({ client_id: ID, label: 'Test', site_ids: null })

  expect(result).toMatchObject({
    url: expect.stringMatching(/^https:\/\/www\.ecr\.com\.au\/portal\/[\w-]{32}$/),
  })
})

test('an emailed invite opens on the ECR domain', async () => {
  m.rows.client_links = { id: ID, token: 'tok', revoked_at: null, expires_at: null, scope: 'full' }
  m.rows.contacts = { name: 'Pat', email: 'pat@example.com' }

  await sendClientLinkInvite({ link_id: ID, client_id: ID, contact_id: ID, origin: VERCEL })

  const { html } = m.sendEmail.mock.calls[0][0]
  expect(html).toContain('https://www.ecr.com.au/portal/tok')
  expect(html).not.toContain('vercel.app')
})

test('a quote email deep-links to the ECR domain', async () => {
  m.rows.quotes = { id: 'q1', number: 'Q-1', title: 'Works', client_id: ID }
  m.rows.contacts = [{ name: 'Pat', email: 'pat@example.com' }]
  m.rows.client_links = [{ id: ID, token: 'tok', revoked_at: null, expires_at: null }]

  await notifyClientQuoteSent({ quoteId: 'q1' })

  const { html } = m.sendEmail.mock.calls[0][0]
  expect(html).toContain('https://www.ecr.com.au/portal/tok/approvals/quote/q1')
  expect(html).not.toContain('vercel.app')
})
