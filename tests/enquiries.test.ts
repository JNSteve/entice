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
import {
  enquiryNoteSchema,
  enquiryQuoteSchema,
  enquirySubmitSchema,
} from '@/lib/zod'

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
        expect(canTransitionEnquiry(from, to), `${from} to ${to}`).toBe(
          allowed[from].includes(to)
        )
      }
    }
  })

  it('never offers quoted as a manual move', () => {
    expect(ENQUIRY_STATUSES.some((s) => canTransitionEnquiry(s, 'quoted'))).toBe(false)
  })

  it('rejects statuses it does not know', () => {
    expect(canTransitionEnquiry('archived', 'new')).toBe(false)
    expect(canTransitionEnquiry('new', 'archived')).toBe(false)
  })

  it('offers a quote only on open enquiries with none yet', () => {
    expect(canQuoteEnquiry('new', null)).toBe(true)
    expect(canQuoteEnquiry('contacted', null)).toBe(true)
    expect(canQuoteEnquiry('new', 'q1')).toBe(false)
    expect(canQuoteEnquiry('quoted', null)).toBe(false)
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
    expect(
      looksAutomated({ honeypot: '', startedAt: now - (MIN_FILL_MS - 1), now })
    ).toBe(true)
  })

  it('flags a missing or future start time', () => {
    expect(looksAutomated({ honeypot: '', startedAt: NaN, now })).toBe(true)
    expect(looksAutomated({ honeypot: '', startedAt: now + 5000, now })).toBe(true)
  })

  it('passes a normal submit', () => {
    expect(looksAutomated({ honeypot: '', startedAt: now - 20_000, now })).toBe(false)
    expect(looksAutomated({ honeypot: '  ', startedAt: now - MIN_FILL_MS, now })).toBe(false)
  })
})

describe('enquirySubmitSchema', () => {
  const base = {
    name: 'Zz Test',
    message: 'Shed roof',
    service: 'asbestos',
    phone: '0400 000 000',
  }

  it('accepts a minimal enquiry and trims it', () => {
    const r = enquirySubmitSchema.safeParse({ ...base, name: '  Zz Test ' })
    expect(r.success && r.data.name).toBe('Zz Test')
  })

  it('needs a name and a message', () => {
    expect(enquirySubmitSchema.safeParse({ ...base, name: '  ' }).success).toBe(false)
    expect(enquirySubmitSchema.safeParse({ ...base, message: '' }).success).toBe(false)
  })

  it('needs a phone or an email, and reports it on the phone field', () => {
    const r = enquirySubmitSchema.safeParse({ ...base, phone: '' })
    expect(r.success).toBe(false)
    expect(!r.success && r.error.issues[0].path).toEqual(['phone'])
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

  it('defaults the service and turns blank optional fields into null', () => {
    const r = enquirySubmitSchema.safeParse({
      name: 'Zz',
      message: 'Hi',
      phone: '0400',
      company: ' ',
      location: '',
    })
    expect(r.success && [r.data.service, r.data.company, r.data.location]).toEqual([
      'other',
      null,
      null,
    ])
  })
})

describe('office schemas', () => {
  it('needs a client id for an existing client', () => {
    expect(
      enquiryQuoteSchema.safeParse({ mode: 'existing', title: 'T' }).success
    ).toBe(false)
  })

  it('needs a name and a known type for a new client', () => {
    expect(
      enquiryQuoteSchema.safeParse({
        mode: 'new',
        title: 'T',
        client_name: ' ',
        client_type: 'private',
      }).success
    ).toBe(false)
    expect(
      enquiryQuoteSchema.safeParse({
        mode: 'new',
        title: 'T',
        client_name: 'Zz Client',
        client_type: 'private',
      }).success
    ).toBe(true)
  })

  it('clears an empty note', () => {
    const r = enquiryNoteSchema.safeParse({ office_note: '   ' })
    expect(r.success && r.data.office_note).toBeNull()
  })
})

describe('quote prefill', () => {
  it('titles the quote from the service and place', () => {
    expect(
      enquiryQuoteTitle({ service: 'asbestos', location: 'Tweed Heads', name: 'Zz' })
    ).toBe('Asbestos removal and remediation, Tweed Heads')
    expect(
      enquiryQuoteTitle({ service: 'other', location: null, name: 'Zz Test' })
    ).toBe('Website enquiry, Zz Test')
  })

  it('carries the enquiry into the notes, skipping what was not given', () => {
    const notes = enquiryQuoteNotes({
      number: 'ENQ-0001',
      name: 'Zz Test',
      company: null,
      phone: '0400',
      email: null,
      location: 'Tweed Heads',
      message: 'Shed roof',
    })
    expect(notes).toBe(
      'From website enquiry ENQ-0001\nName: Zz Test\nPhone: 0400\nSite: Tweed Heads\n\nShed roof'
    )
  })
})
