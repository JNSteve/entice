'use client'

import { useActionState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { CheckIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENQUIRY_SERVICES,
  ENQUIRY_SERVICE_LABELS,
  type EnquiryService,
} from '@/lib/enquiries'
import { submitEnquiry, type EnquiryFormState } from './actions'

// Controls are sized for thumbs and use text-base so iOS does not zoom the
// page when one takes focus (a focused control under 16px triggers it).
const control =
  'w-full rounded-md border border-input bg-card px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20'

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-primary">
        {label}
        {hint && (
          <span className="font-normal text-muted-foreground">{` ${hint}`}</span>
        )}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** Maps a ?service= value from the Services page onto a form option. */
function serviceFromQuery(value: string | null): EnquiryService | null {
  const key = value === 'contaminated-land' ? 'contaminated_land' : value
  return (ENQUIRY_SERVICES as readonly string[]).includes(key ?? '')
    ? (key as EnquiryService)
    : null
}

export function EnquiryForm({ phone }: { phone: string | null }) {
  // When the form became usable in this browser. Sent with every submit so
  // the server can tell a person from a script (looksAutomated). It is kept
  // in a ref and added at submit time, not held in a hidden input: React
  // resets uncontrolled inputs after an action, which would blank it and
  // make an honest second attempt look automated.
  const readyAt = useRef<number | null>(null)
  const serviceRef = useRef<HTMLSelectElement>(null)
  const sentRef = useRef<HTMLDivElement>(null)

  const [state, formAction, pending] = useActionState<EnquiryFormState, FormData>(
    async (prev, formData) => {
      formData.set('started', String(readyAt.current ?? ''))
      return submitEnquiry(prev, formData)
    },
    { status: 'idle' }
  )

  // The page is static, so both of these are read in the browser after
  // mount: the ready time, and a ?service= preselection from the Services
  // page (reading it on the server would make the page dynamic).
  useEffect(() => {
    readyAt.current = Date.now()
    const fromQuery = serviceFromQuery(
      new URLSearchParams(window.location.search).get('service')
    )
    if (fromQuery && serviceRef.current) serviceRef.current.value = fromQuery
  }, [])

  // The confirmation is much shorter than the form it replaces, so without
  // this the visitor is left looking at the footer. Focusing it also lets a
  // screen reader announce it.
  const sent = state.status === 'sent'
  useEffect(() => {
    if (!sent || !sentRef.current) return
    sentRef.current.scrollIntoView({ block: 'center' })
    sentRef.current.focus({ preventScroll: true })
  }, [sent])

  if (state.status === 'sent') {
    return (
      <div
        ref={sentRef}
        tabIndex={-1}
        role="status"
        className="outline-none flex flex-col gap-4 rounded-md border border-border bg-card p-8"
      >
        <span className="flex size-11 items-center justify-center rounded-md bg-primary">
          <CheckIcon aria-hidden className="size-5 text-[#c9a868]" />
        </span>
        <h2 className="text-2xl font-semibold tracking-tight text-primary">
          Thanks, we have your enquiry.
        </h2>
        <p className="leading-relaxed text-muted-foreground">
          {state.number
            ? `Your reference is ${state.number}. We will be in touch, usually within one business day.`
            : 'We will be in touch, usually within one business day.'}
        </p>
        {phone && (
          <p className="leading-relaxed text-muted-foreground">
            {`If it is urgent, call us on ${phone}.`}
          </p>
        )}
      </div>
    )
  }

  const values = state.status === 'error' ? state.values : {}
  const errors = (state.status === 'error' && state.fieldErrors) || {}
  const invalid = (name: string) =>
    errors[name]
      ? { 'aria-invalid': true as const, 'aria-describedby': `${name}-error` }
      : {}

  return (
    <form
      action={formAction}
      noValidate
      className="flex flex-col gap-5 rounded-md border border-border bg-card p-6 sm:p-8"
    >
      {state.status === 'error' && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {state.message}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Your name" error={errors.name}>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            defaultValue={values.name}
            className={cn(control, 'h-12')}
            {...invalid('name')}
          />
        </Field>
        <Field id="company" label="Company" hint="(optional)" error={errors.company}>
          <input
            id="company"
            name="company"
            type="text"
            autoComplete="organization"
            maxLength={160}
            defaultValue={values.company}
            className={cn(control, 'h-12')}
            {...invalid('company')}
          />
        </Field>
        <Field id="phone" label="Phone" error={errors.phone}>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={40}
            defaultValue={values.phone}
            className={cn(control, 'h-12')}
            {...invalid('phone')}
          />
        </Field>
        <Field id="email" label="Email" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={200}
            defaultValue={values.email}
            className={cn(control, 'h-12')}
            {...invalid('email')}
          />
        </Field>
        <Field id="service" label="What do you need?" error={errors.service}>
          <select
            ref={serviceRef}
            // React applies a select's defaultValue only when it mounts, so
            // remount it when a failed submit hands the chosen value back.
            key={values.service ?? 'initial'}
            id="service"
            name="service"
            defaultValue={values.service || 'other'}
            className={cn(control, 'h-12')}
            {...invalid('service')}
          >
            {ENQUIRY_SERVICES.map((service) => (
              <option key={service} value={service}>
                {ENQUIRY_SERVICE_LABELS[service]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="location"
          label="Site suburb or postcode"
          hint="(optional)"
          error={errors.location}
        >
          <input
            id="location"
            name="location"
            type="text"
            autoComplete="address-level2"
            maxLength={160}
            defaultValue={values.location}
            className={cn(control, 'h-12')}
            {...invalid('location')}
          />
        </Field>
      </div>

      <Field id="message" label="Tell us about the job" error={errors.message}>
        <textarea
          id="message"
          name="message"
          required
          rows={6}
          maxLength={4000}
          defaultValue={values.message}
          placeholder="What have you found, where is it, and when do you need it dealt with?"
          className={cn(control, 'py-3 leading-relaxed')}
          {...invalid('message')}
        />
      </Field>

      {/* Trap for automated submits. People never see or reach this field. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {'We use your details to reply to you. See our '}
          <Link href="/privacy" className="font-medium text-primary underline">
            privacy page
          </Link>
          .
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 shrink-0 items-center justify-center rounded-md bg-primary px-7 text-base font-semibold text-primary-foreground transition-colors hover:bg-[#1d2a52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
        >
          {pending ? 'Sending…' : 'Send enquiry'}
        </button>
      </div>
    </form>
  )
}
