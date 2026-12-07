import { describe, expect, it } from 'vitest'
import { claim, shown, visible } from '@/content/site/claims'
import { company } from '@/content/site/company'
import { services } from '@/content/site/services'
import { about } from '@/content/site/about'
import { certification } from '@/content/site/certification'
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
    const items = [
      { id: 1, confirmed: true },
      { id: 2, confirmed: false },
    ]
    expect(visible(items, false).map((i) => i.id)).toEqual([1])
    expect(visible(items, true)).toHaveLength(2)
  })
})

describe('site content', () => {
  // The drafting standard from ECR's own document brief: plain words, no
  // filler, and no em dashes in public copy.
  const banned =
    /\b(robust|comprehensive|leverage|world[- ]class|cutting[- ]edge|seamless|solutions?)\b|—/i

  const texts = [
    company.tagline,
    company.description,
    company.hero.headline,
    company.hero.lead,
    company.areaBlurb,
    ...company.hero.slides.map((s) => s.caption),
    ...company.choices.flatMap((c) => [c.title, c.body]),
    ...services.flatMap((s) => [
      s.short,
      s.intro,
      s.forWho,
      ...s.includes,
      ...s.pending.map((p) => p.value),
    ]),
    ...about.intro,
    ...about.reasons.flatMap((r) => [r.title, r.body]),
    ...about.howWeWork.flatMap((r) => [r.title, r.body]),
    ...about.directors.flatMap((d) => [d.value.title, d.value.bio]),
    ...work.flatMap((w) => [w.title, w.summary, ...w.points]),
    certification.value.title,
    certification.value.lead,
    ...certification.value.standards.flatMap((s) => [s.name, s.meaning]),
  ]

  it('has the five services in order with unique slugs', () => {
    expect(services.map((s) => s.slug)).toEqual([
      'asbestos',
      'demolition',
      'civil',
      'contaminated-land',
      'hazmat',
    ])
  })

  it('keeps to the drafting standard', () => {
    expect(texts.filter((t) => banned.test(t))).toEqual([])
  })

  it('every photo slot has alt text', () => {
    const photos = [
      ...company.hero.slides.map((s) => s.photo),
      ...company.gallery,
      ...services.flatMap((s) => (s.photo ? [s.photo] : [])),
      ...work.map((w) => w.photo),
    ]
    expect(photos.filter((p) => p.alt.trim() === '')).toEqual([])
  })

  it('work cards carry a suburb and state, never a street address', () => {
    expect(work.filter((w) => /\d/.test(w.suburb))).toEqual([])
    expect(work.filter((w) => !/, (QLD|NSW)$/.test(w.suburb))).toEqual([])
  })

  it('hides Our work from the menu until a card is confirmed', () => {
    const anyConfirmed = work.some((w) => w.confirmed)
    expect(navLinks(false).some((l) => l.href === '/our-work')).toBe(anyConfirmed)
    expect(navLinks(true).some((l) => l.href === '/our-work')).toBe(work.length > 0)
  })

  it('publishes no contact detail or named person without confirmation', () => {
    // Guards against flipping a flag by accident: this list is the claims
    // that are confirmed today. Update it when the owner confirms one.
    const confirmed = [
      company.legalName.confirmed && 'legalName',
      company.abn.confirmed && 'abn',
      company.phone.confirmed && 'phone',
      company.email.confirmed && 'email',
      ...about.directors.map((d) => d.confirmed && `director:${d.value.title}`),
      ...about.credentials.map((c) => c.confirmed && `credential:${c.value.label}`),
      ...work.map((w) => w.confirmed && `work:${w.slug}`),
      certification.confirmed && 'certification',
    ].filter(Boolean)
    // 2026-12-02: the owner gave hello@ecr.com.au as the public email, then
    // said the live site must not have blanks: legal name, ABN and phone
    // from the portal's Settings, the directors by role (no names) and the
    // two asbestos licences confirmed from the regulator's letters.
    // 2026-12-07: the ISO 9001, 14001 and 45001 certification, confirmed
    // from the three certificates and the certifier's public register.
    expect(confirmed).toEqual([
      'legalName',
      'abn',
      'phone',
      'email',
      'director:Director, Compliance and Technical',
      'director:Director, Site Delivery',
      'director:Director, Operations',
      'credential:Class A asbestos removal licence',
      'credential:Class B asbestos removal licence',
      'certification',
    ])
    // No director is named in public until the owner says so.
    expect(about.directors.filter((d) => d.confirmed && d.value.name)).toEqual([])
  })
})
