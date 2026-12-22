// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const m = vi.hoisted(() => ({ createClientLink: vi.fn(), setClientLinkSites: vi.fn() }))
vi.mock('@/lib/client-links', () => ({
  createClientLink: m.createClientLink,
  setClientLinkSites: m.setClientLinkSites,
  revokeClientLink: vi.fn(),
  sendClientLinkInvite: vi.fn(),
  setClientLinkFinancials: vi.fn(),
  setClientLinkNotifications: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))

import { PortalLinks, type ClientLinkRow } from '../src/app/(office)/clients/[id]/portal-links'

const BOWLS = { id: 'site-a', name: 'Bowls Club' }
const SCHOOL = { id: 'site-b', name: 'School' }

const link: ClientLinkRow = {
  id: 'link-1',
  token: 'tok',
  label: 'Bowls only',
  created_at: '2026-12-01T00:00:00Z',
  expires_at: null,
  revoked_at: null,
  show_financials: false,
  notifications_enabled: true,
  scope: 'full',
  site_id: null,
  site_ids: [BOWLS.id],
}

function show(sites = [BOWLS, SCHOOL], links: ClientLinkRow[] = []) {
  render(
    <PortalLinks
      clientId="client-1"
      clientName="Rohrig"
      companyName="ECR"
      contacts={[]}
      sites={sites}
      links={links}
      canManage
    />
  )
}
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

beforeEach(() => {
  m.createClientLink.mockReset().mockResolvedValue({ id: 'l', token: 't', url: 'https://x.test' })
  m.setClientLinkSites.mockReset().mockResolvedValue({})
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(cleanup)

test('with several sites, a link cannot be issued until the choice is made', async () => {
  show()
  fireEvent.click(button('Issue portal link'))
  expect(button('Issue link').disabled).toBe(true)

  fireEvent.click(screen.getByLabelText('Only these sites'))
  expect(button('Issue link').disabled).toBe(true)

  fireEvent.click(screen.getByRole('checkbox', { name: 'Bowls Club' }))
  fireEvent.click(button('Issue link'))
  await waitFor(() =>
    expect(m.createClientLink).toHaveBeenCalledWith(
      expect.objectContaining({ site_ids: [BOWLS.id] })
    )
  )
})

test('all sites is sent as an open-ended choice', async () => {
  show()
  fireEvent.click(button('Issue portal link'))
  fireEvent.click(screen.getByLabelText(/^All sites/))
  fireEvent.click(button('Issue link'))
  await waitFor(() =>
    expect(m.createClientLink).toHaveBeenCalledWith(expect.objectContaining({ site_ids: null }))
  )
})

test('a one-site client is not asked', () => {
  show([BOWLS])
  fireEvent.click(button('Issue portal link'))
  expect(screen.queryByText('Which sites can they see?')).toBeNull()
  expect(button('Issue link').disabled).toBe(false)
})

test('the list shows what a link covers and lets it be changed', async () => {
  show([BOWLS, SCHOOL], [link])
  expect(screen.getByText('Bowls Club')).toBeTruthy()

  fireEvent.click(button('Change sites on Bowls only'))
  fireEvent.click(screen.getByRole('checkbox', { name: 'School' }))
  fireEvent.click(button('Save sites'))
  await waitFor(() =>
    expect(m.setClientLinkSites).toHaveBeenCalledWith('link-1', 'client-1', [BOWLS.id, SCHOOL.id])
  )
})

test('register poster links show their site and cannot be changed', () => {
  show([BOWLS, SCHOOL], [{ ...link, scope: 'register', site_id: SCHOOL.id, site_ids: null }])
  expect(screen.getByText('School')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Change sites/ })).toBeNull()
})
