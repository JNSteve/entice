// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Invitation } from '@/lib/subbies'
import { OnboardingForm } from '@/app/submit/subbie/[token]/onboarding-form'
import { submitSubbie } from '@/app/submit/subbie/[token]/actions'

vi.mock('@/app/submit/subbie/[token]/actions', () => ({ submitSubbie: vi.fn(async () => ({})) }))
vi.mock('@/components/SignaturePad', () => ({
  SignaturePad: ({ onChange }: { onChange: (value: string) => void }) =>
    <button type="button" onClick={() => onChange('data:image/png;base64,AAAA')}>Draw signature</button>,
}))
const invite: Invitation = {
  revision: crypto.randomUUID(), company: 'zz Test', first: true, asbestos: true, needsCover: true,
  types: [{ name: 'Health monitoring', category: 'medical', id: crypto.randomUUID() }],
  people: [], certificates: [], reason: null,
}
const token = crypto.randomUUID()
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals() })

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}
async function evidence() {
  const upload = vi.fn(async () => ({ ok: true, json: async () => ({ id: crypto.randomUUID() }) }))
  vi.stubGlobal('fetch', upload)
  const inputs = screen.getAllByLabelText('Evidence')
  for (const input of inputs) {
    fireEvent.change(input, { target: { files: [new File(['%PDF-1.4'], 'zz.pdf', { type: 'application/pdf' })] } })
  }
  await waitFor(() => expect(screen.getAllByText('Uploaded')).toHaveLength(inputs.length))
  return upload
}

describe('standing subbie form', () => {
  it('submits the initial bundle with the requested ticket, cover answer and signed agreement', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    render(<OnboardingForm invite={invite} token={token} />)
    expect(screen.getByText(/Do not send clinical/)).toBeTruthy()
    expect(screen.queryByText('White card')).toBeNull()
    fill('ABN', '11 000 000 000')
    fill('Contact name', 'zz Person')
    fill('Phone', '0400000000')
    fill('Email', 'zz@example.com')
    fill('Full name', 'zz Worker')
    fill('Issue date', '2025-05-01')
    fill('Expiry or review date', '2030-01-01')
    fill('Authorised representative', 'zz Person')
    fill('Position', 'Director')
    fireEvent.click(screen.getByLabelText('no'))
    for (const input of screen.getAllByLabelText('Expiry date')) fireEvent.change(input, { target: { value: '2030-01-01' } })
    for (const input of screen.getAllByLabelText('Policy or licence number')) fireEvent.change(input, { target: { value: 'zz1' } })
    const upload = await evidence()
    expect(upload).toHaveBeenCalledTimes(4)
    expect(upload).toHaveBeenLastCalledWith('/submit/subbie/' + token + '/file',
      expect.objectContaining({ headers: { 'x-purpose': invite.types[0].id, 'x-revision': invite.revision } }))
    const agree = screen.getByLabelText(/I have read/) as HTMLInputElement
    expect(agree.disabled).toBe(true)
    fireEvent.click(screen.getByText('Open IMS-F-05 PDF'))
    fireEvent.click(agree)
    fireEvent.click(screen.getByText('Draw signature'))
    fireEvent.submit(agree.closest('form')!)
    await screen.findByText('Sent for review')
    expect(submitSubbie).toHaveBeenCalledWith(token, expect.objectContaining({
      cover: false, business: expect.objectContaining({ abn: '11000000000' }),
      signature: expect.objectContaining({ signer: 'zz Person', agreed: true }),
    }))
  })

  it('renews just one existing ticket and never asks for the agreement again', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    const people = [{ id: crypto.randomUUID(), name: 'zz Worker' }]
    render(<OnboardingForm token={token} invite={{ ...invite, first: false, needsCover: false, people }} />)
    expect(screen.queryByText('General agreement')).toBeNull()
    fireEvent.click(screen.getByText('Update tickets'))
    fireEvent.click(screen.getByLabelText('Health monitoring'))
    fill('Issue date', '2025-01-01')
    fill('Expiry or review date', '2030-01-01')
    await evidence()
    fireEvent.submit(screen.getByText('Send for review').closest('form')!)
    await screen.findByText('Sent for review')
    expect(submitSubbie).toHaveBeenCalledWith(token, {
      revision: invite.revision, documents: [], workers: [{ ...people[0], tickets: [expect.objectContaining({ type: invite.types[0].id })] }],
    })
  })
})
